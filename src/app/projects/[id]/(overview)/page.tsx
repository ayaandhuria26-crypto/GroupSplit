import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ProjectHomePage } from "@/frontend/projects/ProjectHomePage";
import { loadProjectHome } from "@/middle/projects/home";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  // The dashboard has a link to every project, and each asks for its title ahead
  // of time. Loading all those projects for that would be wasted (see proxy.ts).
  const isVisit = (await headers()).has("x-visit");
  if (!isVisit) return { title: "Project · GroupSplit" };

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
