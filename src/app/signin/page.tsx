import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignInPage } from "@/frontend/auth/SignInPage";
import { firstParam, safeNextPath, withNext } from "@/middle/auth/redirects";
import { getSessionUser } from "@/middle/auth/session";
import { isAuthConfigured } from "@/middle/auth/signIn";
import { isDemoOn } from "@/middle/demo/password";

export const metadata: Metadata = { title: "Sign in · GroupSplit" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SignIn({ searchParams }: Props) {
  const params = await searchParams;
  const next = firstParam(params.next);

  if (await getSessionUser()) redirect(safeNextPath(next));

  return (
    <SignInPage
      signInHref={withNext("/auth/google", next)}
      configured={isAuthConfigured()}
      invited={safeNextPath(next).startsWith("/join/")}
      error={firstParam(params.error)}
      demoHref={isDemoOn() ? "/signin/demo" : null}
    />
  );
}
