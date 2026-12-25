import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Every function takes the caller's client, so row-level security and the
// task trigger decide what each person may read or change.

export type TaskSize = "S" | "M" | "L";
export type TaskStatus = "todo" | "doing" | "done";
export type SizeSource = "rubric" | "ai" | "teacher" | "group_agreed";

export type Task = {
  id: string;
  title: string;
  description: string | null;
  size: TaskSize;
  sizeSource: SizeSource;
  ownerId: string | null;
  ownerName: string | null;
  dueDate: string | null;
  status: TaskStatus;
  agreedBy: string[];
  // Goes up when something people agree to changes.
  agreementVersion: number;
  completedAt: string | null;
  createdAt: string;
};

export type JoinedMember = {
  userId: string;
  name: string;
};

export type TaskProject = {
  id: string;
  name: string;
  status: "active" | "submitted" | "archived";
  creatorId: string | null;
  dueDate: string | null;
  members: JoinedMember[];
};

export type TaskWrite = {
  title: string;
  description: string | null;
  size: TaskSize;
  ownerId: string | null;
  dueDate: string | null;
};

export class TaskQueryError extends Error {
  readonly code: string | undefined;

  constructor(message: string, code?: string) {
    super(message);
    this.name = "TaskQueryError";
    this.code = code;
  }
}

type PostgrestLikeError = { message: string; code?: string };

function fail(context: string, error: PostgrestLikeError): never {
  throw new TaskQueryError(`${context}: ${error.message}`, error.code);
}

type ProjectRow = {
  id: string;
  name: string;
  status: TaskProject["status"];
  created_by: string | null;
  due_date: string | null;
  members: { user_id: string | null; joined_at: string | null; created_at: string; profile: { name: string } | null }[];
};

// Null when the project doesn't exist or the caller can't see it.
export async function findTaskProject(supabase: SupabaseClient, projectId: string): Promise<TaskProject | null> {
  const { data, error } = await supabase
    .from("projects")
    .select("id, name, status, created_by, due_date, members(user_id, joined_at, created_at, profile:profiles(name))")
    .eq("id", projectId)
    .maybeSingle<ProjectRow>();

  if (error) fail("findTaskProject", error);
  if (!data) return null;

  const members = [...data.members]
    .filter((member) => member.user_id !== null && member.joined_at !== null)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map<JoinedMember>((member) => ({
      userId: member.user_id as string,
      name: member.profile?.name ?? "Unknown member",
    }));

  return { id: data.id, name: data.name, status: data.status, creatorId: data.created_by, dueDate: data.due_date, members };
}

type TaskRow = {
  id: string;
  title: string;
  description: string | null;
  size: TaskSize;
  size_source: SizeSource;
  owner_id: string | null;
  due_date: string | null;
  status: TaskStatus;
  agreed_by: string[];
  agreement_version: number;
  completed_at: string | null;
  created_at: string;
  owner: { name: string } | null;
};

const TASK_COLUMNS =
  "id, title, description, size, size_source, owner_id, due_date, status, agreed_by, agreement_version, completed_at, created_at, " +
  "owner:profiles!tasks_owner_id_fkey(name)";

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    size: row.size,
    sizeSource: row.size_source,
    ownerId: row.owner_id,
    ownerName: row.owner?.name ?? null,
    dueDate: row.due_date,
    status: row.status,
    agreedBy: row.agreed_by ?? [],
    agreementVersion: row.agreement_version,
    completedAt: row.completed_at,
    createdAt: row.created_at,
  };
}

export async function listProjectTasks(supabase: SupabaseClient, projectId: string): Promise<Task[]> {
  const { data, error } = await supabase
    .from("tasks")
    .select(TASK_COLUMNS)
    .eq("project_id", projectId)
    .order("created_at", { ascending: true })
    .returns<TaskRow[]>();

  if (error) fail("listProjectTasks", error);
  return (data ?? []).map(toTask);
}

export async function findTask(supabase: SupabaseClient, projectId: string, taskId: string): Promise<Task | null> {
  const { data, error } = await supabase
    .from("tasks")
    .select(TASK_COLUMNS)
    .eq("project_id", projectId)
    .eq("id", taskId)
    .maybeSingle<TaskRow>();

  if (error) fail("findTask", error);
  return data ? toTask(data) : null;
}

// Returns the new task's id. Students can only propose group-agreed sizes; the
// database enforces this too.
export async function createTask(supabase: SupabaseClient, projectId: string, input: TaskWrite): Promise<string> {
  const { data, error } = await supabase
    .from("tasks")
    .insert({
      project_id: projectId,
      title: input.title,
      description: input.description,
      size: input.size,
      size_source: "group_agreed",
      owner_id: input.ownerId,
      due_date: input.dueDate,
    })
    .select("id")
    .single<{ id: string }>();

  if (error) fail("createTask", error);
  return data.id;
}

// Several at once, in this order. Returns the id of the first one.
export async function createTasks(supabase: SupabaseClient, projectId: string, tasks: readonly TaskWrite[]): Promise<string> {
  const { data, error } = await supabase
    .from("tasks")
    .insert(
      tasks.map((task) => ({
        project_id: projectId,
        title: task.title,
        description: task.description,
        size: task.size,
        size_source: "group_agreed",
        owner_id: task.ownerId,
        due_date: task.dueDate,
      })),
    )
    .select("id")
    .returns<{ id: string }[]>();

  if (error) fail("createTasks", error);
  return data[0].id;
}

export async function updateTask(
  supabase: SupabaseClient,
  projectId: string,
  taskId: string,
  input: TaskWrite,
): Promise<void> {
  const { data, error } = await supabase
    .from("tasks")
    .update({
      title: input.title,
      description: input.description,
      size: input.size,
      owner_id: input.ownerId,
      due_date: input.dueDate,
    })
    .eq("project_id", projectId)
    .eq("id", taskId)
    .select("id");

  if (error) fail("updateTask", error);
  if (!data || data.length === 0) throw new TaskQueryError("updateTask: task not found", "P0002");
}

// Only works while nobody has the task, so two people tapping at the same moment
// can't both get it. False means someone else was first.
export async function takeTask(
  supabase: SupabaseClient,
  projectId: string,
  taskId: string,
  userId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("tasks")
    .update({ owner_id: userId })
    .eq("project_id", projectId)
    .eq("id", taskId)
    .is("owner_id", null)
    .select("id");

  if (error) fail("takeTask", error);
  return (data ?? []).length > 0;
}

// The opposite of takeTask. Only while the same person still has the task and
// hasn't started it. False means that something changed.
export async function giveBackTask(
  supabase: SupabaseClient,
  projectId: string,
  taskId: string,
  userId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("tasks")
    .update({ owner_id: null })
    .eq("project_id", projectId)
    .eq("id", taskId)
    .eq("owner_id", userId)
    .eq("status", "todo")
    .select("id");

  if (error) fail("giveBackTask", error);
  return (data ?? []).length > 0;
}

export async function setTaskStatus(
  supabase: SupabaseClient,
  projectId: string,
  taskId: string,
  status: TaskStatus,
): Promise<void> {
  const { data, error } = await supabase
    .from("tasks")
    .update({ status })
    .eq("project_id", projectId)
    .eq("id", taskId)
    .select("id");

  if (error) fail("setTaskStatus", error);
  if (!data || data.length === 0) throw new TaskQueryError("setTaskStatus: task not found", "P0002");
}

export async function deleteTask(supabase: SupabaseClient, projectId: string, taskId: string): Promise<void> {
  const { data, error } = await supabase
    .from("tasks")
    .delete()
    .eq("project_id", projectId)
    .eq("id", taskId)
    .select("id");

  if (error) fail("deleteTask", error);
  if (!data || data.length === 0) throw new TaskQueryError("deleteTask: task not found", "P0002");
}

// seenVersion is the version on the person's screen; the database refuses if the
// task has changed since.
export async function agreeToTask(supabase: SupabaseClient, taskId: string, seenVersion: number): Promise<void> {
  const { error } = await supabase.rpc("agree_to_task", { p_task_id: taskId, p_seen_version: seenVersion });
  if (error) fail("agreeToTask", error);
}

export async function withdrawTaskAgreement(supabase: SupabaseClient, taskId: string): Promise<void> {
  const { error } = await supabase.rpc("withdraw_task_agreement", { p_task_id: taskId });
  if (error) fail("withdrawTaskAgreement", error);
}
