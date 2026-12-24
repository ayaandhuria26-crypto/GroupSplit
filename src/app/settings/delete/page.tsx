import type { Metadata } from "next";
import { DeleteAccountPage } from "@/frontend/account/DeleteAccountPage";
import { loadSoloProjects } from "@/middle/account/service";
import { requireUser } from "@/middle/auth/session";

export const metadata: Metadata = { title: "Delete your account · GroupSplit" };

export default async function Page() {
  const user = await requireUser("/settings/delete");
  const projects = await loadSoloProjects(user);

  return <DeleteAccountPage soloProjectNames={projects.map((project) => project.name)} />;
}
