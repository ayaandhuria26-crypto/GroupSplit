"use server";

import { notFound, redirect } from "next/navigation";
import { countDemoAccounts, countDemoTry } from "@/backend/demo/accounts";
import { DEFAULT_AFTER_SIGN_IN } from "@/middle/auth/redirects";
import { getSessionUser } from "@/middle/auth/session";
import { isDemoVisitor } from "@/middle/google/driveConnection";
import { reportPath } from "@/middle/report/page";
import { removeOldestDemo } from "./cleanUp";
import { startDemo } from "./enter";
import { demoMode, isDemoOn, isDemoPassword } from "./password";
import { PEOPLE } from "./story";

// In 15 minutes, for everyone together. Nobody's address is saved, so there is
// no limit per person. Enough for a whole jury that starts at the same moment.
const MOST_TRIES = 60;

// Demos that exist at the same time, so nobody can fill up the database.
const MOST_DEMOS = 100;

export type EnterDemoState = { error?: string };

export async function enterDemoAction(_previous: EnterDemoState, formData: FormData): Promise<EnterDemoState> {
  if (!isDemoOn()) notFound();
  // Somebody who is signed in keeps their own account. In the demo, they get a fresh one.
  const user = await getSessionUser();
  const isInDemo = user !== null && (await isDemoVisitor(user.id));
  if (user && !isInDemo) redirect(DEFAULT_AFTER_SIGN_IN);

  const needsPassword = demoMode() === "password" && !isInDemo;
  const typed = String(formData.get("password") ?? "");
  if (needsPassword && !typed.trim()) return { error: "Type the demo password first." };

  let projectId: string;
  try {
    // The try counts before anyone looks at the password, so guessing gets no
    // answers anymore once there were too many.
    if ((await countDemoTry()) > MOST_TRIES) {
      return { error: "There were too many tries in the last 15 minutes. Wait a little, then try again." };
    }
    if (needsPassword && !isDemoPassword(typed)) {
      return { error: "That isn’t the demo password. Check it and try again." };
    }

    const isFull = (await countDemoAccounts()) >= MOST_DEMOS * PEOPLE.length;
    if (isFull && !(await removeOldestDemo(new Date()))) {
      return { error: "Too many people are trying the demo right now. Please try again in an hour." };
    }
    projectId = await startDemo();
  } catch (error) {
    console.error("A demo could not be started:", error instanceof Error ? error.message : error);
    return { error: "The demo didn’t open. It isn’t your fault. Please try again in a moment." };
  }

  // The report shows best what the site is about. redirect() works by throwing,
  // so it stays outside the try block.
  redirect(reportPath(projectId));
}
