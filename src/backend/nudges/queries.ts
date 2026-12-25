import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readAll } from "../account/queries";
import { ProjectQueryError } from "../projects/queries";
import { createSupabaseAdminClient } from "../supabase/admin";
import type { TaskStatus } from "../tasks/queries";

// "notification" is a reminder from the site, "urgent" is a ping from a teammate.
export type NudgeType = "notification" | "urgent";

function fail(context: string, error: { message: string; code?: string }): never {
  throw new ProjectQueryError(`${context}: ${error.message}`, error.code);
}

export type OpenNudge = {
  type: NudgeType;
  // Null for a reminder from the site, and when that person deleted their account.
  fromName: string | null;
  projectId: string;
  projectName: string;
  task: { id: string; title: string; status: TaskStatus; dueDate: string | null; ownerId: string | null };
};

type NudgeRow = {
  type: NudgeType;
  from: { name: string } | null;
  project: { id: string; name: string };
  task: { id: string; title: string; status: TaskStatus; due_date: string | null; owner_id: string | null };
};

// What this person hasn't answered yet, newest first, in projects that are still open.
export async function listOpenNudges(supabase: SupabaseClient, userId: string): Promise<OpenNudge[]> {
  const { data, error } = await supabase
    .from("nudges")
    .select(
      "type, from:profiles!nudges_from_id_fkey(name), project:projects!inner(id, name), " +
        "task:tasks!inner(id, title, status, due_date, owner_id)",
    )
    .eq("to_id", userId)
    .eq("status", "sent")
    .eq("project.status", "active")
    .order("created_at", { ascending: false })
    .limit(100)
    .returns<NudgeRow[]>();

  if (error) fail("listOpenNudges", error);
  return (data ?? []).map(({ type, from, project, task }) => ({
    type,
    fromName: from?.name ?? null,
    projectId: project.id,
    projectName: project.name,
    task: { id: task.id, title: task.title, status: task.status, dueDate: task.due_date, ownerId: task.owner_id },
  }));
}

// The rest writes nudges or reads other people's, which only the server may.
// The caller must have checked who is asking.

export async function addNudges(
  nudges: { projectId: string; fromId: string | null; toId: string; taskId: string; type: NudgeType }[],
): Promise<void> {
  if (nudges.length === 0) return;
  const { error } = await createSupabaseAdminClient()
    .from("nudges")
    .insert(
      nudges.map(({ projectId, fromId, toId, taskId, type }) => ({
        project_id: projectId,
        from_id: fromId,
        to_id: toId,
        task_id: taskId,
        type,
      })),
    );
  if (error) fail("addNudges", error);
}

// Everything somebody was asked about this task. Returns how many there were.
export async function answerNudges({ projectId, taskId, userId }: { projectId: string; taskId: string; userId: string }): Promise<number> {
  const { data, error } = await createSupabaseAdminClient()
    .from("nudges")
    .update({ status: "answered", answered_at: new Date().toISOString() })
    .eq("project_id", projectId)
    .eq("to_id", userId)
    .eq("task_id", taskId)
    .eq("status", "sent")
    .select("id");
  if (error) fail("answerNudges", error);
  return data.length;
}

export async function countPings(projectId: string, toId: string, since: Date): Promise<number> {
  const { count, error } = await createSupabaseAdminClient()
    .from("nudges")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId)
    .eq("to_id", toId)
    .eq("type", "urgent")
    .gte("created_at", since.toISOString());
  if (error) fail("countPings", error);
  return count ?? 0;
}

export async function hasDayOff(projectId: string, userId: string, day: string): Promise<boolean> {
  const { count, error } = await createSupabaseAdminClient()
    .from("excused_days")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .eq("day", day);
  if (error) fail("hasDayOff", error);
  return (count ?? 0) > 0;
}

export type DueTask = { id: string; title: string; projectId: string; ownerId: string; status: TaskStatus; dueDate: string };

// Unfinished tasks of open projects that are due by this day.
export async function listDueTasks(lastDay: string): Promise<DueTask[]> {
  const rows = await readAll((from, to) =>
    createSupabaseAdminClient()
      .from("tasks")
      .select("id, title, project_id, owner_id, status, due_date, project:projects!inner(status, is_demo)")
      .neq("status", "done")
      .not("owner_id", "is", null)
      .lte("due_date", lastDay)
      .eq("project.status", "active")
      .eq("project.is_demo", false)
      .order("id")
      .range(from, to)
      .returns<{ id: string; title: string; project_id: string; owner_id: string; status: TaskStatus; due_date: string }[]>(),
  );
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    projectId: row.project_id,
    ownerId: row.owner_id,
    status: row.status,
    dueDate: row.due_date,
  }));
}

// Everything that was sent about those tasks.
export async function listNudgesAboutDueTasks(
  lastDay: string,
): Promise<{ taskId: string | null; toId: string; type: string; status: string; at: string }[]> {
  const rows = await readAll((from, to) =>
    createSupabaseAdminClient()
      .from("nudges")
      .select("task_id, to_id, type, status, created_at, task:tasks!inner(status), project:projects!inner(status)")
      .neq("task.status", "done")
      .lte("task.due_date", lastDay)
      .eq("project.status", "active")
      .order("id")
      .range(from, to)
      .returns<{ task_id: string | null; to_id: string; type: string; status: string; created_at: string }[]>(),
  );
  return rows.map((row) => ({
    taskId: row.task_id,
    toId: row.to_id,
    type: row.type,
    status: row.status,
    at: row.created_at,
  }));
}

// Everyone who has this day off, as "project person".
export async function listDaysOff(day: string): Promise<Set<string>> {
  const { data, error } = await createSupabaseAdminClient()
    .from("excused_days")
    .select("project_id, user_id")
    .eq("day", day)
    .returns<{ project_id: string; user_id: string }[]>();
  if (error) fail("listDaysOff", error);
  return new Set((data ?? []).map((row) => `${row.project_id} ${row.user_id}`));
}
