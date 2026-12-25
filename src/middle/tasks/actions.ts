"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { splitOpenTasks } from "@/backend/scoring/engine";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import {
  agreeToTask,
  createTask,
  deleteTask,
  findTask,
  findTaskProject,
  giveBackTask,
  listProjectTasks,
  setTaskStatus,
  takeTask,
  TaskQueryError,
  updateTask,
  withdrawTaskAgreement,
  type TaskProject,
} from "@/backend/tasks/queries";
import { requireUser } from "@/middle/auth/session";
import { pingOwner } from "@/middle/nudges/ping";
import { isUuid } from "@/middle/projects/validation";
import { isFree, tasksToSplit } from "./autoSplit";
import { boardHref, parseFilter } from "./board";
import { friendlyTaskError, GENERIC_TASK_ERROR } from "./errors";
import { boardViewer, changeProblem, type BoardViewer } from "./permissions";
import {
  agreedToAllMessage,
  movedMessage,
  quoted,
  splitMessage,
  takenMessage,
  undoneMessage,
  type AgreeToAllOutcome,
  type TaskResult,
} from "./results";
import { leaveSavedNote } from "./savedNote";
import { givenText, parseGiven, splitPlan } from "./split";
import { isTaskStatus, parseSeenTasks, validateTask, type TaskFieldErrors } from "./validation";

export type TaskFormState = {
  error?: string;
  fieldErrors?: TaskFieldErrors;
  values?: { title: string; description: string; size: string; ownerId: string; dueDate: string };
  // The name of the task "Add and start another" just saved.
  added?: string;
  // Goes up with every answer, so the form starts again with fresh fields.
  round?: number;
};

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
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
export async function saveTaskAction(previous: TaskFormState, formData: FormData): Promise<TaskFormState> {
  const projectId = field(formData, "projectId");
  const taskId = field(formData, "taskId") || null;
  const round = (previous.round ?? 0) + 1;

  const user = await requireUser(taskId ? `${boardHref(projectId)}/${taskId}/edit` : `${boardHref(projectId)}/new`);
  if (!isUuid(projectId) || (taskId !== null && !isUuid(taskId))) {
    return { error: friendlyTaskError("P0002"), round };
  }

  const values = {
    title: field(formData, "title"),
    description: field(formData, "description"),
    size: field(formData, "size"),
    ownerId: field(formData, "ownerId"),
    dueDate: field(formData, "dueDate"),
  };

  let savedId: string;
  try {
    const supabase = await createSupabaseServerClient();
    const [project, task] = await Promise.all([
      findTaskProject(supabase, projectId),
      taskId ? findTask(supabase, projectId, taskId) : null,
    ]);
    if (!project || (taskId && !task)) return { error: friendlyTaskError("P0002"), values, round };

    const problem = changeProblem(project, task, boardViewer(project, user.id));
    if (problem) return { error: problem, values, round };

    // Someone who left the group stays on the work they finished.
    const possibleOwners = [...project.members.map((member) => member.userId), ...(task?.ownerId ? [task.ownerId] : [])];
    const result = validateTask(values, possibleOwners);
    if (!result.ok) return { fieldErrors: result.errors, values, round };

    if (task) await updateTask(supabase, projectId, task.id, result.value);
    savedId = task ? task.id : await createTask(supabase, projectId, result.value);
    values.title = result.value.title;
  } catch (error) {
    const code = codeOf(error);
    return { error: code ? friendlyTaskError(code) : GENERIC_TASK_ERROR, values, round };
  }

  revalidatePath(boardHref(projectId));

  // The next task is often for the same person or day, so those two stay.
  if (!taskId && field(formData, "then") === "another") {
    return { added: quoted(values.title), values: { ...values, title: "", description: "", size: "M" }, round };
  }

  await leaveSavedNote(projectId, savedId, taskId ? "saved" : "added");
  // A new task might not fit the list they came from, so show everyone's.
  redirect(boardHref(projectId, taskId ? parseFilter(field(formData, "show")) : "everyone", savedId));
}

type Outcome = Omit<TaskResult, "at">;

// Every button on the board comes through here. The answer goes back to the
// page they are on, so the filter and their place on the page stay the same.
export async function taskAction(_previous: TaskResult | null, formData: FormData): Promise<TaskResult> {
  const projectId = field(formData, "projectId");
  const user = await requireUser(boardHref(projectId));
  if (!isUuid(projectId)) return { ok: false, message: friendlyTaskError("P0002"), at: Date.now() };

  let outcome: Outcome;
  try {
    outcome = await runTaskAction(user.id, projectId, formData);
  } catch (error) {
    outcome = { ok: false, message: friendlyTaskError(codeOf(error)) };
  }

  revalidatePath(boardHref(projectId));
  return { ...outcome, at: Date.now() };
}

async function runTaskAction(userId: string, projectId: string, formData: FormData): Promise<Outcome> {
  const supabase = await createSupabaseServerClient();
  const project = await findTaskProject(supabase, projectId);
  if (!project) throw new TaskQueryError("taskAction: project not found", "P0002");

  const viewer = boardViewer(project, userId);
  const problem = changeProblem(project, null, viewer);
  if (problem) return { ok: false, message: problem };

  switch (field(formData, "do")) {
    case "agree-all":
      return agreeToAll(supabase, projectId, formData);
    case "plan-split":
      return planSplit(supabase, project);
    case "auto-split":
      return autoSplit(supabase, project, formData);
    case "undo-split":
      return undoSplit(supabase, project, formData);
    default:
      return changeOneTask(supabase, project, viewer, formData);
  }
}

async function changeOneTask(
  supabase: SupabaseClient,
  project: TaskProject,
  viewer: BoardViewer,
  formData: FormData,
): Promise<Outcome> {
  const taskId = field(formData, "taskId");
  const task = isUuid(taskId) ? await findTask(supabase, project.id, taskId) : null;
  if (!task) throw new TaskQueryError("taskAction: task not found", "P0002");

  switch (field(formData, "do")) {
    case "agree": {
      const seenVersion = Number(field(formData, "seenVersion") || NaN);
      if (!Number.isInteger(seenVersion)) throw new TaskQueryError("taskAction: bad version", "GS409");
      await agreeToTask(supabase, task.id, seenVersion);
      return { ok: true, message: `You agreed to ${quoted(task.title)}.` };
    }

    case "withdraw":
      await withdrawTaskAgreement(supabase, task.id);
      return { ok: true, message: `You withdrew your agreement to ${quoted(task.title)}.` };

    case "take": {
      const taken = await takeTask(supabase, project.id, task.id, viewer.id);
      if (!taken) return { ok: false, message: `Someone else just took ${quoted(task.title)}.` };
      return { ok: true, message: takenMessage(task.title, project.members.length) };
    }

    case "status": {
      const status = field(formData, "status");
      if (!isTaskStatus(status)) throw new TaskQueryError("taskAction: bad status");
      const problem = changeProblem(project, task, viewer);
      if (problem) return { ok: false, message: problem };
      await setTaskStatus(supabase, project.id, task.id, status);
      return { ok: true, message: movedMessage(task.title, task.status, status), movedTaskId: task.id };
    }

    case "delete": {
      const problem = changeProblem(project, task, viewer);
      if (problem) return { ok: false, message: problem };
      await deleteTask(supabase, project.id, task.id);
      return { ok: true, message: `${quoted(task.title)} was deleted.` };
    }

    case "ping":
      return pingOwner(project, task, viewer.id);

    default:
      throw new TaskQueryError("taskAction: unknown action");
  }
}

// Asks scoring/split.py who should get the free tasks. Nothing changes yet.
async function planSplit(supabase: SupabaseClient, project: TaskProject): Promise<Outcome> {
  const tasks = await listProjectTasks(supabase, project.id);
  if (!tasks.some(isFree)) return { ok: false, message: "Somebody has every task already." };

  const owners = await splitOpenTasks(tasksToSplit(tasks), project.members.map((member) => member.userId));
  return { ok: true, message: "Nothing has changed yet.", plan: splitPlan(tasks, project.members, owners) };
}

// Gives out the tasks the way the page showed it. takeTask skips one that
// somebody took in the meantime.
async function autoSplit(supabase: SupabaseClient, project: TaskProject, formData: FormData): Promise<Outcome> {
  const planned = parseGiven(formData.getAll("given"));
  const possible = planned.filter(({ userId }) => project.members.some((member) => member.userId === userId));
  const taken = await Promise.all(
    possible.map(async (given) => ((await takeTask(supabase, project.id, given.taskId, given.userId)) ? [given] : [])),
  );

  const given = taken.flat();
  return { ok: given.length > 0, message: splitMessage(given.length, planned.length), undo: given.map(givenText) };
}

async function undoSplit(supabase: SupabaseClient, project: TaskProject, formData: FormData): Promise<Outcome> {
  const planned = parseGiven(formData.getAll("given"));
  const undone = await Promise.all(
    planned.map(({ taskId, userId }) => giveBackTask(supabase, project.id, taskId, userId)),
  );
  const count = undone.filter(Boolean).length;
  return { ok: count > 0, message: undoneMessage(count, planned.length) };
}

// Each task is agreed to on its own, with the version that was on the screen, so
// one that changed in the meantime doesn't stop the others.
async function agreeToAll(supabase: SupabaseClient, projectId: string, formData: FormData): Promise<Outcome> {
  const tasks = new Map((await listProjectTasks(supabase, projectId)).map((task) => [task.id, task]));
  const outcome: AgreeToAllOutcome = { agreed: 0, changed: [], failed: [], deleted: 0 };

  await Promise.all(
    parseSeenTasks(formData.getAll("seen")).map(async ({ taskId, version }) => {
      const task = tasks.get(taskId);
      if (!task) {
        outcome.deleted += 1;
        return;
      }
      try {
        await agreeToTask(supabase, taskId, version);
        outcome.agreed += 1;
      } catch (error) {
        const code = codeOf(error);
        if (code === "GS409") outcome.changed.push(task.title);
        else if (code === "P0002") outcome.deleted += 1;
        else outcome.failed.push(task.title);
      }
    }),
  );

  return { ok: outcome.changed.length + outcome.failed.length === 0, message: agreedToAllMessage(outcome) };
}
