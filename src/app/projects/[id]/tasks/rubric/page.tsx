import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RubricPage } from "@/frontend/rubric/RubricPage";
import { loadTaskEditor } from "@/middle/tasks/service";

export const metadata: Metadata = { title: "Tasks from a rubric · GroupSplit" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // The same check as for a new task: who is asking, and is the project open.
  const editor = await loadTaskEditor(id, null);
  if (!editor) notFound();

  return <RubricPage editor={editor} />;
}
