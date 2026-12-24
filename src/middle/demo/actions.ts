"use server";

import { notFound, redirect } from "next/navigation";
import { countDemoAccounts, countDemoTry } from "@/backend/demo/accounts";
import { DEFAULT_AFTER_SIGN_IN } from "@/middle/auth/redirects";
import { getSessionUser } from "@/middle/auth/session";
import { reportPath } from "@/middle/report/page";
import { startDemo } from "./enter";
import { isDemoOn, isDemoPassword } from "./password";
import { PEOPLE } from "./story";

// In 15 minutes, for everyone together. Nobody's address is saved, so there is
// no limit per person.
const MOST_TRIES = 30;

// Demos that exist at the same time. Somebody who got hold of the password
// can't fill up the database.
const MOST_DEMOS = 100;

export type EnterDemoState = { error?: string };

export async function enterDemoAction(_previous: EnterDemoState, formData: FormData): Promise<EnterDemoState> {
  if (!isDemoOn()) notFound();
  // Somebody who is signed in keeps their own account.
  if (await getSessionUser()) redirect(DEFAULT_AFTER_SIGN_IN);

  const typed = formData.get("password");
  if (typeof typed !== "string" || !typed.trim()) return { error: "Type the demo password first." };

  let projectId: string;
  try {
    // The try counts before anyone looks at the password, so guessing gets no
    // answers any more once there were too many.
    if ((await countDemoTry()) > MOST_TRIES) {
      return { error: "There were too many tries. Wait 15 minutes, then try again." };
    }
    if (!isDemoPassword(typed)) return { error: "That isn’t the demo password. Check it and try again." };

    if ((await countDemoAccounts()) >= MOST_DEMOS * PEOPLE.length) {
      return { error: "Too many people are trying the demo today. Please come back tomorrow." };
    }
    projectId = await startDemo();
  } catch (error) {
    console.error("A demo could not be started:", error instanceof Error ? error.message : error);
    return { error: "The demo didn’t open. It isn’t your password. Please try again in a moment." };
  }

  // The report shows best what the site is about. redirect() works by throwing,
  // so it stays outside the try block.
  redirect(reportPath(projectId));
}
