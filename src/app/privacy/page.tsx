import type { Metadata } from "next";
import { PrivacyPage } from "@/frontend/info/PrivacyPage";
import { getSessionUser } from "@/middle/auth/session";

export const metadata: Metadata = { title: "Privacy · GroupSplit" };

export default async function Page() {
  return <PrivacyPage signedIn={(await getSessionUser()) !== null} />;
}
