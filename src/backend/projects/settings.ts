import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "../supabase/admin";
import { ProjectQueryError } from "./queries";

// The database decides who may do these. Only the person who started the
// project, while they are in it, can change it, remove people or delete it.
// Anyone can leave. When it refuses, no row changes, so that is checked too.
export const NOTHING_CHANGED = "nothing_changed";

type WriteResult = { data: unknown[] | null; error: { message: string; code?: string } | null };

function mustChangeSomething(context: string, { data, error }: WriteResult): void {
  if (error) throw new ProjectQueryError(`${context}: ${error.message}`, error.code);
  if (!data || data.length === 0) throw new ProjectQueryError(`${context}: nothing was changed`, NOTHING_CHANGED);
}

export async function updateProjectDetails(
  supabase: SupabaseClient,
  projectId: string,
  input: { name: string; className: string | null; dueDate: string | null },
): Promise<void> {
  mustChangeSomething(
    "updateProjectDetails",
    await supabase
      .from("projects")
      .update({ name: input.name, class_name: input.className, due_date: input.dueDate })
      .eq("id", projectId)
      .select("id"),
  );
}

export async function replaceInviteCode(supabase: SupabaseClient, projectId: string): Promise<void> {
  const { data: code, error } = await supabase.rpc("new_invite_code");
  if (error) throw new ProjectQueryError(`replaceInviteCode: ${error.message}`, error.code);

  mustChangeSomething(
    "replaceInviteCode",
    await supabase.from("projects").update({ invite_code: code }).eq("id", projectId).select("id"),
  );
}

// Used for leaving and for removing someone else. The database gives their
// unfinished tasks back to the group, and keeps a person who was removed out.
export async function removeFromProject(supabase: SupabaseClient, projectId: string, userId: string): Promise<void> {
  mustChangeSomething(
    "removeFromProject",
    await supabase.from("members").delete().eq("project_id", projectId).eq("user_id", userId).select("id"),
  );
}

export async function allowBackIn(supabase: SupabaseClient, projectId: string, userId: string): Promise<void> {
  mustChangeSomething(
    "allowBackIn",
    await supabase
      .from("project_removals")
      .delete()
      .eq("project_id", projectId)
      .eq("user_id", userId)
      .select("user_id"),
  );
}

export async function deleteProject(supabase: SupabaseClient, projectId: string): Promise<void> {
  mustChangeSomething("deleteProject", await supabase.from("projects").delete().eq("id", projectId).select("id"));
}

export type RemovedPerson = { userId: string; name: string; removedAt: string };

type RemovalRow = { user_id: string; removed_at: string; profile: { name: string } | null };

// Needs the secret key: someone who was removed shares no project with the
// person who removed them, so their name is hidden. The caller must have
// checked that this is for the person who started the project.
export async function listRemovedPeople(projectId: string): Promise<RemovedPerson[]> {
  const { data, error } = await createSupabaseAdminClient()
    .from("project_removals")
    .select("user_id, removed_at, profile:profiles!project_removals_user_id_fkey(name)")
    .eq("project_id", projectId)
    .order("removed_at")
    .returns<RemovalRow[]>();

  if (error) throw new ProjectQueryError(`listRemovedPeople: ${error.message}`, error.code);
  return (data ?? []).map((row) => ({
    userId: row.user_id,
    name: row.profile?.name ?? "Unknown member",
    removedAt: row.removed_at,
  }));
}

// Also needs the secret key, and the caller must have checked that the person
// may delete the project.
export async function listProjectFileIds(projectId: string): Promise<string[]> {
  const { data, error } = await createSupabaseAdminClient()
    .from("stored_files")
    .select("id")
    .eq("project_id", projectId)
    .returns<{ id: string }[]>();

  if (error) throw new ProjectQueryError(`listProjectFileIds: ${error.message}`, error.code);
  return (data ?? []).map((row) => row.id);
}
