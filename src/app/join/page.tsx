import type { Metadata } from "next";
import { JoinPage } from "@/frontend/projects/JoinPages";
import { requireUser } from "@/middle/auth/session";

export const metadata: Metadata = { title: "Join a project · GroupSplit" };

export default async function Page() {
  await requireUser("/join");
  return <JoinPage />;
}
