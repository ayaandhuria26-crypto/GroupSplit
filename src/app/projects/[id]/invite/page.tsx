import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { InviteScreen } from "@/frontend/projects/invite/InviteScreen";
import { loadProjectHome } from "@/middle/projects/home";

export const metadata: Metadata = { title: "Invite your group · GroupSplit" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = await loadProjectHome(id);
  if (!project || !project.people.some((person) => person.isViewer)) notFound();
  // A finished project takes no new people. Its overview shows that it's finished.
  if (project.status !== "active") redirect(`/projects/${project.id}`);

  return <InviteScreen project={project} />;
}
