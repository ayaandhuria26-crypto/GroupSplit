import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ProjectQueryError } from "./queries";

// The database writes these rows itself whenever a task changes hands, is
// reopened or is deleted, and when the project joins or leaves a class (see
// supabase/migrations).
const TASK_CHANGES = ["task_reassigned", "task_reopened", "task_deleted", "class_joined", "class_left"];
const NEWEST = 30;

// Which of these are filled in depends on the action. People are stored as ids.
export type TaskChangeDetails = {
  title?: string;
  status?: string;
  owner_id?: string | null;
  from?: string | null;
  to?: string | null;
  by_teacher?: boolean;
};

export type TaskChangeEntry = {
  id: number;
  // Null when that person has deleted their account.
  actorId: string | null;
  action: string;
  details: TaskChangeDetails;
  at: string;
};

type AuditRow = {
  id: number;
  actor_id: string | null;
  action: string;
  details: TaskChangeDetails;
  created_at: string;
};

// Newest first. Row-level security lets only the group read them.
export async function listTaskChanges(supabase: SupabaseClient, projectId: string): Promise<TaskChangeEntry[]> {
  const { data, error } = await supabase
    .from("audit_log")
    .select("id, actor_id, action, details, created_at")
    .eq("project_id", projectId)
    .in("action", TASK_CHANGES)
    .order("id", { ascending: false })
    .limit(NEWEST)
    .returns<AuditRow[]>();

  if (error) throw new ProjectQueryError(`listTaskChanges: ${error.message}`, error.code);

  return (data ?? []).map((row) => ({
    id: row.id,
    actorId: row.actor_id,
    action: row.action,
    details: row.details,
    at: row.created_at,
  }));
}
