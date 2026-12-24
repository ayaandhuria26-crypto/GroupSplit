import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectHomePage } from "@/frontend/projects/ProjectHomePage";
import { loadProjectHome } from "@/middle/projects/home";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const project = await loadProjectHome(id);
  return { title: `${project?.name ?? "Project"} · GroupSplit` };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const project = await loadProjectHome(id);
  if (!project) notFound();

  return <ProjectHomePage project={project} />;
}
