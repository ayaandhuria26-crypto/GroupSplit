import "server-only";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { findTask, findTaskProject, listProjectTasks, type Task, type TaskProject } from "@/backend/tasks/queries";
import { requireUser } from "@/middle/auth/session";
import { isUuid } from "@/middle/projects/validation";
import { summarizeAgreement, type AgreementSummary } from "./agreement";

export type BoardTask = Task & { agreement: AgreementSummary };

export type TaskBoard = {
  project: TaskProject;
  viewerId: string;
  tasks: BoardTask[];
};

export type TaskEditor = {
  project: TaskProject;
  task: Task | null;
};

// Null means "not found or not yours"; the page shows the same 404 for both.
export async function loadTaskBoard(projectId: string): Promise<TaskBoard | null> {
  const user = await requireUser(`/projects/${projectId}/tasks`);
  if (!isUuid(projectId)) return null;

  const supabase = await createSupabaseServerClient();
  const project = await findTaskProject(supabase, projectId);
  if (!project) return null;

  const tasks = await listProjectTasks(supabase, projectId);
  return {
    project,
    viewerId: user.id,
    tasks: tasks.map((task) => ({ ...task, agreement: summarizeAgreement(task.agreedBy, project.members, user.id) })),
  };
}

// taskId null = a new task.
export async function loadTaskEditor(projectId: string, taskId: string | null): Promise<TaskEditor | null> {
  const next = taskId ? `/projects/${projectId}/tasks/${taskId}/edit` : `/projects/${projectId}/tasks/new`;
  await requireUser(next);
  if (!isUuid(projectId) || (taskId !== null && !isUuid(taskId))) return null;

  const supabase = await createSupabaseServerClient();
  const project = await findTaskProject(supabase, projectId);
  if (!project) return null;

  if (taskId === null) return { project, task: null };

  const task = await findTask(supabase, projectId, taskId);
  return task ? { project, task } : null;
}
