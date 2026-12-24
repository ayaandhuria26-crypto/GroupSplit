import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ProjectQueryError } from "../projects/queries";
import { createSupabaseAdminClient } from "../supabase/admin";

// What people put into the report themselves: points for their teammates, "this
// looks right", and comments. Reads and writes take the caller's client, so the
// database decides what each person may see and change.

type PostgrestLikeError = { message: string; code?: string };

function fail(context: string, error: PostgrestLikeError): never {
  throw new ProjectQueryError(`${context}: ${error.message}`, error.code);
}

export async function isRatingOn(supabase: SupabaseClient, projectId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("projects")
    .select("peer_rating_enabled")
    .eq("id", projectId)
    .maybeSingle<{ peer_rating_enabled: boolean }>();

  if (error) fail("isRatingOn", error);
  return data?.peer_rating_enabled ?? false;
}

// The points this person gave, by teammate. Empty when they haven't rated yet.
export async function loadMyRatings(
  supabase: SupabaseClient,
  projectId: string,
  userId: string,
): Promise<Record<string, number>> {
  const { data, error } = await supabase
    .from("peer_ratings")
    .select("ratee_id, points")
    .eq("project_id", projectId)
    .eq("rater_id", userId)
    .returns<{ ratee_id: string; points: number }[]>();

  if (error) fail("loadMyRatings", error);
  return Object.fromEntries((data ?? []).map((row) => [row.ratee_id, row.points]));
}

// Replaces everything the caller gave before, or nothing at all.
export async function saveMyRatings(
  supabase: SupabaseClient,
  projectId: string,
  points: Record<string, number>,
): Promise<void> {
  const { error } = await supabase.rpc("save_my_ratings", { p_project_id: projectId, p_points: points });
  if (error) fail("saveMyRatings", error);
}

export type Confirmation = {
  userId: string;
  // Everyone's percent as this person saw it when they said yes.
  shares: Record<string, number>;
};

export async function listConfirmations(supabase: SupabaseClient, projectId: string): Promise<Confirmation[]> {
  const { data, error } = await supabase
    .from("report_confirmations")
    .select("user_id, shares")
    .eq("project_id", projectId)
    .returns<{ user_id: string; shares: Record<string, number> }[]>();

  if (error) fail("listConfirmations", error);
  return (data ?? []).map((row) => ({ userId: row.user_id, shares: row.shares }));
}

// The browser can't write these, because it could then claim that other numbers
// were on the screen. The caller must have checked that this person is in the
// project and that it's open.
export async function saveConfirmation(
  projectId: string,
  userId: string,
  shares: Record<string, number>,
): Promise<void> {
  const { error } = await createSupabaseAdminClient()
    .from("report_confirmations")
    .upsert({ project_id: projectId, user_id: userId, shares, confirmed_at: new Date().toISOString() });
  if (error) fail("saveConfirmation", error);
}

export type ReportComment = {
  id: string;
  // Null when that person deleted their account.
  userId: string | null;
  body: string;
  createdAt: string;
};

// Oldest first.
export async function listReportComments(supabase: SupabaseClient, projectId: string): Promise<ReportComment[]> {
  const { data, error } = await supabase
    .from("report_comments")
    .select("id, user_id, body, created_at")
    .eq("project_id", projectId)
    .order("created_at")
    .order("id")
    .returns<{ id: string; user_id: string | null; body: string; created_at: string }[]>();

  if (error) fail("listReportComments", error);
  return (data ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    body: row.body,
    createdAt: row.created_at,
  }));
}

export async function addReportComment(
  supabase: SupabaseClient,
  projectId: string,
  userId: string,
  body: string,
): Promise<void> {
  const { error } = await supabase
    .from("report_comments")
    .insert({ project_id: projectId, user_id: userId, body });
  if (error) fail("addReportComment", error);
}

// Only one's own, and only while the project is open.
export async function deleteReportComment(
  supabase: SupabaseClient,
  projectId: string,
  commentId: string,
): Promise<void> {
  const { error } = await supabase.from("report_comments").delete().eq("project_id", projectId).eq("id", commentId);
  if (error) fail("deleteReportComment", error);
}
