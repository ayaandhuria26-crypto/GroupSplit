import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TasksPage } from "@/frontend/tasks/TasksPage";
import { parseFilter, type BoardFilter } from "@/middle/tasks/board";
import { loadTaskBoard } from "@/middle/tasks/service";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ show?: string | string[] }>;
};

const TITLES: Record<BoardFilter, string> = {
  everyone: "Tasks",
  mine: "Your tasks",
  agree: "Tasks that need your OK",
};

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { show } = await searchParams;
  return { title: `${TITLES[parseFilter(show)]} · GroupSplit` };
}

export default async function Page({ params, searchParams }: Props) {
  const [{ id }, { show }] = await Promise.all([params, searchParams]);
  const filter = parseFilter(show);
  const board = await loadTaskBoard(id, filter);
  if (!board) notFound();

  return <TasksPage board={board} filter={filter} />;
}
