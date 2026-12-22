import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TaskFormPage } from "@/frontend/tasks/TaskFormPage";
import { loadTaskEditor } from "@/middle/tasks/service";

export const metadata: Metadata = { title: "Add task · GroupSplit" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const editor = await loadTaskEditor(id, null);
  if (!editor) notFound();

  return <TaskFormPage editor={editor} />;
}
