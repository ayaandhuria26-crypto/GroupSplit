import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignInPage } from "@/frontend/auth/SignInPage";
import { firstParam, safeNextPath, withNext } from "@/middle/auth/redirects";
import { getSessionUser } from "@/middle/auth/session";
import { isAuthConfigured } from "@/middle/auth/signIn";
import { demoMode } from "@/middle/demo/password";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Someone who sends an invite link in a chat gets this title under it.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const next = firstParam((await searchParams).next);
  return isInvite(next)
    ? { title: "You’re invited to a group project · GroupSplit" }
    : { title: "Sign in · GroupSplit" };
}

export default async function SignIn({ searchParams }: Props) {
  const params = await searchParams;
  const next = firstParam(params.next);

  if (await getSessionUser()) redirect(safeNextPath(next));

  return (
    <SignInPage
      signInHref={withNext("/auth/google", next)}
      configured={isAuthConfigured()}
      invited={isInvite(next)}
      error={firstParam(params.error)}
      demo={demoMode()}
    />
  );
}

function isInvite(next: string | undefined): boolean {
  return safeNextPath(next).startsWith("/join/");
}
