import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TaskFormPage } from "@/frontend/tasks/TaskFormPage";
import { loadTaskEditor } from "@/middle/tasks/service";

export const metadata: Metadata = { title: "Edit task · GroupSplit" };

export default async function Page({ params }: { params: Promise<{ id: string; taskId: string }> }) {
  const { id, taskId } = await params;
  const editor = await loadTaskEditor(id, taskId);
  if (!editor) notFound();

  return <TaskFormPage editor={editor} />;
}
