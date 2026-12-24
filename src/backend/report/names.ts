import "server-only";
import { createSupabaseAdminClient } from "../supabase/admin";

// Names for the ids in a report. Someone who deleted their account isn't in the
// answer. Uses the secret key, because the teacher's link works without signing in.
export async function loadPeopleNames(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();

  const { data, error } = await createSupabaseAdminClient()
    .from("profiles")
    .select("id, name")
    .in("id", ids)
    .returns<{ id: string; name: string }[]>();
  if (error) throw new Error(`loadPeopleNames: ${error.message}`);
  return new Map((data ?? []).map(({ id, name }) => [id, name]));
}
