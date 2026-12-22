import type { Metadata } from "next";
import { NewProjectPage } from "@/frontend/projects/NewProjectPage";
import { requireUser } from "@/middle/auth/session";

export const metadata: Metadata = { title: "New project · GroupSplit" };

export default async function Page() {
  await requireUser("/projects/new");
  return <NewProjectPage />;
}
