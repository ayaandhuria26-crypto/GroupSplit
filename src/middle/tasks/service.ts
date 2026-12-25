import "server-only";
import { countComments } from "@/backend/chat/queries";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { findTask, findTaskProject, listProjectTasks, type Task, type TaskProject } from "@/backend/tasks/queries";
import { requireUser } from "@/middle/auth/session";
import { isUuid } from "@/middle/projects/validation";
import { boardHref, toBoardTasks, type BoardFilter, type BoardTask } from "./board";
import { boardViewer, changeProblem, type BoardViewer } from "./permissions";
import type { TaskResult } from "./results";
import { readSavedNote } from "./savedNote";

export type TaskBoard = {
  project: TaskProject;
  viewer: BoardViewer;
  tasks: BoardTask[];
  // How many comments each task has, by task id.
  comments: Map<string, number>;
  // Set right after the task form was saved.
  saved: TaskResult | null;
};

export type TaskEditor = {
  project: TaskProject;
  // Null for a new task.
  task: Task | null;
  // Why it can't be changed, or null when it can.
  problem: string | null;
};

// Null means "not found or not yours"; the page shows the same 404 for both.
export async function loadTaskBoard(projectId: string, filter: BoardFilter): Promise<TaskBoard | null> {
  const user = await requireUser(boardHref(projectId, filter));
  if (!isUuid(projectId)) return null;

  const supabase = await createSupabaseServerClient();
  const [project, rows, comments] = await Promise.all([
    findTaskProject(supabase, projectId),
    listProjectTasks(supabase, projectId),
    countComments(supabase, projectId),
  ]);
  if (!project?.members.some(({ userId }) => userId === user.id)) return null;

  const viewer = boardViewer(project, user.id);
  const tasks = toBoardTasks(rows, project.members, viewer);
  return { project, viewer, tasks, comments, saved: await readSavedNote(tasks) };
}

// taskId null = a new task.
export async function loadTaskEditor(projectId: string, taskId: string | null): Promise<TaskEditor | null> {
  const user = await requireUser(taskId ? `${boardHref(projectId)}/${taskId}/edit` : `${boardHref(projectId)}/new`);
  if (!isUuid(projectId) || (taskId !== null && !isUuid(taskId))) return null;

  const supabase = await createSupabaseServerClient();
  const [project, task] = await Promise.all([
    findTaskProject(supabase, projectId),
    taskId ? findTask(supabase, projectId, taskId) : null,
  ]);
  if (!project?.members.some(({ userId }) => userId === user.id) || (taskId && !task)) return null;

  return { project, task, problem: changeProblem(project, task, boardViewer(project, user.id)) };
}
