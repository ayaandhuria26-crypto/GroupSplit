import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TasksPage } from "@/frontend/tasks/TasksPage";
import { messageForErrorKey } from "@/middle/tasks/errors";
import { loadTaskBoard } from "@/middle/tasks/service";

export const metadata: Metadata = { title: "Tasks · GroupSplit" };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;

  const board = await loadTaskBoard(id);
  if (!board) notFound();

  return <TasksPage board={board} error={messageForErrorKey(typeof error === "string" ? error : undefined)} />;
}
