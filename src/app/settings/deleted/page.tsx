import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountDeletedPage } from "@/frontend/account/AccountDeletedPage";
import { getSessionUser } from "@/middle/auth/session";

export const metadata: Metadata = { title: "Account deleted · GroupSplit" };

export default async function Page() {
  // Someone who is signed in still has an account, so this page would be wrong.
  if (await getSessionUser()) redirect("/settings");

  return <AccountDeletedPage />;
}
