import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TaskFormPage } from "@/frontend/tasks/TaskFormPage";
import { parseFilter } from "@/middle/tasks/board";
import { loadTaskEditor } from "@/middle/tasks/service";

export const metadata: Metadata = { title: "Edit task · GroupSplit" };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; taskId: string }>;
  searchParams: Promise<{ show?: string | string[] }>;
}) {
  const [{ id, taskId }, { show }] = await Promise.all([params, searchParams]);
  const editor = await loadTaskEditor(id, taskId);
  if (!editor) notFound();

  return <TaskFormPage editor={editor} filter={parseFilter(show)} />;
}
