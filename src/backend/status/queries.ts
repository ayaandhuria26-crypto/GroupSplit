import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ProjectQueryError } from "../projects/queries";

// "I'm stuck" and "Busy this week". Every function takes the caller's client,
// so the database decides who may read and change them.

export type Status = {
  userId: string;
  kind: "stuck" | "busy";
  note: string | null;
  // The last day somebody is busy. Null when they are stuck.
  untilDay: string | null;
};

function fail(context: string, error: { message: string; code?: string }): never {
  throw new ProjectQueryError(`${context}: ${error.message}`, error.code);
}

export async function listStatuses(supabase: SupabaseClient, projectId: string): Promise<Status[]> {
  const { data, error } = await supabase
    .from("statuses")
    .select("user_id, kind, note, until_day")
    .eq("project_id", projectId)
    .returns<{ user_id: string; kind: Status["kind"]; note: string | null; until_day: string | null }[]>();
  if (error) fail("listStatuses", error);
  return (data ?? []).map((row) => ({ userId: row.user_id, kind: row.kind, note: row.note, untilDay: row.until_day }));
}

// A new one replaces the old one.
export async function saveStatus(supabase: SupabaseClient, projectId: string, status: Status): Promise<void> {
  const { error } = await supabase.from("statuses").upsert({
    project_id: projectId,
    user_id: status.userId,
    kind: status.kind,
    note: status.note,
    until_day: status.untilDay,
    set_at: new Date().toISOString(),
  });
  if (error) fail("saveStatus", error);
}

export async function clearStatus(supabase: SupabaseClient, projectId: string, userId: string): Promise<void> {
  const { error } = await supabase.from("statuses").delete().eq("project_id", projectId).eq("user_id", userId);
  if (error) fail("clearStatus", error);
}
