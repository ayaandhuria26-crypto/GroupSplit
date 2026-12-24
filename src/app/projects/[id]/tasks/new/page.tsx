import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TaskFormPage } from "@/frontend/tasks/TaskFormPage";
import { parseFilter } from "@/middle/tasks/board";
import { loadTaskEditor } from "@/middle/tasks/service";

export const metadata: Metadata = { title: "Add task · GroupSplit" };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ show?: string | string[] }>;
}) {
  const [{ id }, { show }] = await Promise.all([params, searchParams]);
  const editor = await loadTaskEditor(id, null);
  if (!editor) notFound();

  return <TaskFormPage editor={editor} filter={parseFilter(show)} />;
}
