import "server-only";
import { loadTaskBoard } from "@/middle/tasks/service";
import type { TaskStatus } from "@/middle/tasks/types";

// What the help chat gets to know about the project that is open: its board, and
// nothing that the person asking couldn't open themselves.

export type FactTask = {
  title: string;
  owner: string | null;
  isMine: boolean;
  dueDate: string | null;
  status: TaskStatus;
  needsMyOk: boolean;
};

export type ProjectFacts = { isTurnedIn: boolean; dueDate: string | null; members: string[]; tasks: FactTask[] };

// Null for somebody who isn't in the project.
export async function loadProjectFacts(projectId: string): Promise<ProjectFacts | null> {
  const board = await loadTaskBoard(projectId, "everyone");
  if (!board) return null;

  const { project, viewer, tasks } = board;
  return {
    isTurnedIn: project.status !== "active",
    dueDate: project.dueDate,
    members: project.members.map(({ name }) => name),
    tasks: tasks.map(({ title, ownerId, ownerName, dueDate, status, needsMyOk }) => ({
      title,
      owner: ownerName,
      isMine: ownerId === viewer.id,
      dueDate,
      status,
      needsMyOk,
    })),
  };
}
