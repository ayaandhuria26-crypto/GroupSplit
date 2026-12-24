import type { Metadata } from "next";
import { HelpPage } from "@/frontend/info/HelpPage";
import { getSessionUser } from "@/middle/auth/session";

export const metadata: Metadata = { title: "Help · GroupSplit" };

export default async function Page() {
  return <HelpPage signedIn={(await getSessionUser()) !== null} />;
}
