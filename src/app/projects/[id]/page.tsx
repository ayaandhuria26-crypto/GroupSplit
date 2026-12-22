import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectHomePage } from "@/frontend/projects/ProjectHomePage";
import { loadProjectHome } from "@/middle/projects/service";

export const metadata: Metadata = { title: "Project · GroupSplit" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = await loadProjectHome(id);
  if (!project) notFound();

  return <ProjectHomePage project={project} />;
}
