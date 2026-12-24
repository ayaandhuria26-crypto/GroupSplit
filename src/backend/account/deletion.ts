import "server-only";
import { createSupabaseAdminClient } from "../supabase/admin";

// These use the secret key, which skips row-level security, so the caller must
// have checked that the person is deleting their own account. All of them can
// be run again after they already worked.

export async function listStoredFileIds(userId: string): Promise<string[]> {
  const { data, error } = await createSupabaseAdminClient()
    .from("stored_files")
    .select("id")
    .eq("user_id", userId)
    .returns<{ id: string }[]>();
  if (error) throw new Error(`listStoredFileIds: ${error.message}`);
  return (data ?? []).map((row) => row.id);
}

// Their tasks, linked files and saved copies go with them.
export async function deleteProjects(projectIds: string[]): Promise<void> {
  if (projectIds.length === 0) return;
  const { error } = await createSupabaseAdminClient().from("projects").delete().in("id", projectIds);
  if (error) throw new Error(`deleteProjects: ${error.message}`);
}

// An edit made by someone who isn't in the project is saved under their email
// address. That includes a member's edits from before they joined, and deleting
// the account wouldn't reach those.
export async function forgetEditorEmail(email: string): Promise<void> {
  const { error } = await createSupabaseAdminClient()
    .from("activity_events")
    .update({ external_editor_email: null })
    .eq("external_editor_email", email.toLowerCase());
  if (error) throw new Error(`forgetEditorEmail: ${error.message}`);
}

export async function deleteAuthUser(userId: string): Promise<void> {
  const { error } = await createSupabaseAdminClient().auth.admin.deleteUser(userId);
  // Not found means another tab or an earlier try already deleted it.
  if (error && error.code !== "user_not_found") throw new Error(`deleteAuthUser: ${error.message}`);
}
