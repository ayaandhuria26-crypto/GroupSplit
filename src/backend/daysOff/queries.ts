import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ProjectQueryError } from "../projects/queries";

// Days somebody was sick or away. Row-level security gives people their own,
// and a teacher those of the whole class.

export type DayOff = {
  id: string;
  userId: string;
  // A calendar date in school time, like 2027-02-21.
  day: string;
  reason: string | null;
  isConfirmed: boolean;
};

function fail(context: string, error: { message: string; code?: string }): never {
  throw new ProjectQueryError(`${context}: ${error.message}`, error.code);
}

export async function listDaysOff(supabase: SupabaseClient, projectId: string): Promise<DayOff[]> {
  const { data, error } = await supabase
    .from("excused_days")
    .select("id, user_id, day, reason, confirmed_by")
    .eq("project_id", projectId)
    .order("day")
    .returns<{ id: string; user_id: string; day: string; reason: string | null; confirmed_by: string | null }[]>();
  if (error) fail("listDaysOff", error);
  return (data ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    day: row.day,
    reason: row.reason,
    isConfirmed: row.confirmed_by !== null,
  }));
}

export async function addDaysOff(
  supabase: SupabaseClient,
  { projectId, userId, days, reason }: { projectId: string; userId: string; days: string[]; reason: string | null },
): Promise<void> {
  const { error } = await supabase
    .from("excused_days")
    .insert(days.map((day) => ({ project_id: projectId, user_id: userId, day, reason })));
  if (error) fail("addDaysOff", error);
}

export async function removeDayOff(supabase: SupabaseClient, projectId: string, dayOffId: string): Promise<void> {
  const { error } = await supabase.from("excused_days").delete().eq("project_id", projectId).eq("id", dayOffId);
  if (error) fail("removeDayOff", error);
}

// Null takes the confirmation back.
export async function confirmDayOff(
  supabase: SupabaseClient,
  projectId: string,
  dayOffId: string,
  teacherId: string | null,
): Promise<void> {
  const { error } = await supabase
    .from("excused_days")
    .update({ confirmed_by: teacherId })
    .eq("project_id", projectId)
    .eq("id", dayOffId);
  if (error) fail("confirmDayOff", error);
}
