"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import {
  agreeToTask,
  createTask,
  deleteTask,
  findTaskProject,
  setTaskStatus,
  TaskQueryError,
  updateTask,
  withdrawTaskAgreement,
} from "@/backend/tasks/queries";
import { requireUser } from "@/middle/auth/session";
import { isUuid } from "@/middle/projects/validation";
import { errorKeyFor, friendlyTaskError, GENERIC_TASK_ERROR } from "./errors";
import { isTaskStatus, validateTask, type TaskFieldErrors } from "./validation";

export type TaskFormState = {
  error?: string;
  fieldErrors?: TaskFieldErrors;
  values?: { title: string; description: string; size: string; ownerId: string; dueDate: string };
};

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function boardPath(projectId: string): string {
  return `/projects/${projectId}/tasks`;
}

function codeOf(error: unknown): string | undefined {
  if (error instanceof TaskQueryError) {
    console.error(error.message);
    return error.code;
  }
  console.error(error);
  return undefined;
}

// Used by both the new-task and edit-task forms. A missing taskId means "create".
export async function saveTaskAction(_previous: TaskFormState, formData: FormData): Promise<TaskFormState> {
  const projectId = field(formData, "projectId");
  const taskId = field(formData, "taskId") || null;

  await requireUser(taskId ? `${boardPath(projectId)}/${taskId}/edit` : `${boardPath(projectId)}/new`);
  if (!isUuid(projectId) || (taskId !== null && !isUuid(taskId))) {
    return { error: friendlyTaskError("P0002") };
  }

  const values = {
    title: field(formData, "title"),
    description: field(formData, "description"),
    size: field(formData, "size"),
    ownerId: field(formData, "ownerId"),
    dueDate: field(formData, "dueDate"),
  };

  try {
    const supabase = await createSupabaseServerClient();
    const project = await findTaskProject(supabase, projectId);
    if (!project) return { error: friendlyTaskError("P0002"), values };

    const result = validateTask(
      values,
      project.members.map((member) => member.userId),
    );
    if (!result.ok) return { fieldErrors: result.errors, values };

    if (taskId) await updateTask(supabase, projectId, taskId, result.value);
    else await createTask(supabase, projectId, result.value);
  } catch (error) {
    const code = codeOf(error);
    return { error: code ? friendlyTaskError(code) : GENERIC_TASK_ERROR, values };
  }

  revalidatePath(boardPath(projectId));
  redirect(boardPath(projectId));
}

// The quick actions below are plain form posts, so they work without
// JavaScript. On failure they come back to the board with ?error=<key>.

async function runQuickAction(formData: FormData, action: (projectId: string, taskId: string) => Promise<void>) {
  const projectId = field(formData, "projectId");
  const taskId = field(formData, "taskId");

  await requireUser(boardPath(projectId));
  if (!isUuid(projectId) || !isUuid(taskId)) redirect("/projects");

  let errorKey: string | null = null;
  try {
    await action(projectId, taskId);
  } catch (error) {
    errorKey = errorKeyFor(codeOf(error));
  }

  revalidatePath(boardPath(projectId));
  redirect(errorKey ? `${boardPath(projectId)}?error=${errorKey}` : `${boardPath(projectId)}#task-${taskId}`);
}

export async function agreeToTaskAction(formData: FormData): Promise<void> {
  await runQuickAction(formData, async (_projectId, taskId) => {
    await agreeToTask(await createSupabaseServerClient(), taskId);
  });
}

export async function withdrawAgreementAction(formData: FormData): Promise<void> {
  await runQuickAction(formData, async (_projectId, taskId) => {
    await withdrawTaskAgreement(await createSupabaseServerClient(), taskId);
  });
}

export async function setTaskStatusAction(formData: FormData): Promise<void> {
  const status = field(formData, "status");
  await runQuickAction(formData, async (projectId, taskId) => {
    if (!isTaskStatus(status)) throw new TaskQueryError("setTaskStatusAction: bad status", "unknown");
    await setTaskStatus(await createSupabaseServerClient(), projectId, taskId, status);
  });
}

export async function deleteTaskAction(formData: FormData): Promise<void> {
  await runQuickAction(formData, async (projectId, taskId) => {
    await deleteTask(await createSupabaseServerClient(), projectId, taskId);
  });
}
