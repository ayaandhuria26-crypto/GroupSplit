import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ProjectQueryError } from "../projects/queries";

// Both take the caller's client, so the database decides what each person may
// read and write.

export type CheckIn = { id: string; userId: string; did: string; blockers: string | null; createdAt: string };

const NEWEST = 200;

// Newest first.
export async function listCheckIns(supabase: SupabaseClient, projectId: string): Promise<CheckIn[]> {
  const { data, error } = await supabase
    .from("checkins")
    .select("id, user_id, did, blockers, created_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(NEWEST)
    .returns<{ id: string; user_id: string; did: string; blockers: string | null; created_at: string }[]>();

  if (error) throw new ProjectQueryError(`listCheckIns: ${error.message}`, error.code);
  return (data ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    did: row.did,
    blockers: row.blockers,
    createdAt: row.created_at,
  }));
}

export async function addCheckIn(
  supabase: SupabaseClient,
  checkIn: { projectId: string; userId: string; did: string; blockers: string | null },
): Promise<void> {
  const { error } = await supabase.from("checkins").insert({
    project_id: checkIn.projectId,
    user_id: checkIn.userId,
    did: checkIn.did,
    blockers: checkIn.blockers,
  });
  if (error) throw new ProjectQueryError(`addCheckIn: ${error.message}`, error.code);
}
