import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClassProjectPage } from "@/frontend/classes/ClassProjectPage";
import { loadClassProject } from "@/middle/classes/load";

export const metadata: Metadata = { title: "Group · GroupSplit" };

export default async function Page({ params }: { params: Promise<{ id: string; projectId: string }> }) {
  const { id, projectId } = await params;
  const data = await loadClassProject(id, projectId);
  if (!data) notFound();
  return <ClassProjectPage data={data} />;
}
