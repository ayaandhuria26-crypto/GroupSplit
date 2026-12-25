import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DemoSignInPage } from "@/frontend/auth/DemoSignInPage";
import { DEFAULT_AFTER_SIGN_IN } from "@/middle/auth/redirects";
import { getSessionUser } from "@/middle/auth/session";
import { demoMode, isDemoOn } from "@/middle/demo/password";
import { NAMES, VISITOR } from "@/middle/demo/story";

// The form's action makes four accounts and a whole project.
export const maxDuration = 60;

// Without a demo password nothing may show that this page could exist, not even
// the title of the tab.
export async function generateMetadata(): Promise<Metadata> {
  return isDemoOn() ? { title: "Open the demo · GroupSplit" } : {};
}

export default async function DemoSignIn() {
  const user = await getSessionUser();
  if (!isDemoOn()) notFound();
  if (user) redirect(DEFAULT_AFTER_SIGN_IN);

  return <DemoSignInPage visitorName={NAMES[VISITOR]} needsPassword={demoMode() === "password"} />;
}
