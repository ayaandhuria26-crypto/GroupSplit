import "server-only";
import { gunzipSync, gzipSync } from "node:zlib";
import { createSupabaseAdminClient } from "../supabase/admin";

// Snapshots hold students' raw text, so everything here uses the secret-key
// client and nothing here may be sent to the browser.

export type SnapshotItem = {
  id: string;
  projectId: string;
  fileId: string;
  linkedBy: string | null;
  lastSuccessAt: string | null;
  fileModifiedAt: string | null;
  contentSha256: string | null;
};

export type ActivityEvent = {
  userId: string | null;
  // Only set when the editor isn't a member of the project.
  email: string | null;
  type: "edit" | "format_edit" | "before_tracking";
  occurredAt: string;
  size: number;
};

type ClaimedRow = {
  linked_item_id: string;
  project_id: string;
  external_id: string;
  linked_by: string | null;
  last_success_at: string | null;
  file_modified_at: string | null;
  content_sha256: string | null;
};

export async function claimSnapshotItems(limit: number, minAgeSeconds: number): Promise<SnapshotItem[]> {
  const { data, error } = await createSupabaseAdminClient().rpc("claim_snapshot_items", {
    p_limit: limit,
    p_min_age_seconds: minAgeSeconds,
  });
  if (error) throw new Error(`Could not claim files to snapshot: ${error.message}`);

  return ((data ?? []) as ClaimedRow[]).map((row) => ({
    id: row.linked_item_id,
    projectId: row.project_id,
    fileId: row.external_id,
    linkedBy: row.linked_by,
    lastSuccessAt: row.last_success_at,
    fileModifiedAt: row.file_modified_at,
    contentSha256: row.content_sha256,
  }));
}

export async function loadLatestSnapshotText(itemId: string): Promise<string | null> {
  const { data, error } = await createSupabaseAdminClient()
    .from("snapshots")
    .select("content_gz")
    .eq("linked_item_id", itemId)
    .order("taken_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ content_gz: string }>();

  if (error) throw new Error(`Could not load the previous snapshot: ${error.message}`);
  return data ? decodeContent(data.content_gz) : null;
}

export async function recordSnapshotCheck(input: {
  itemId: string;
  // The file time this check started from. If another run has saved since, the
  // database ignores this one.
  expectedModifiedAt: string | null;
  checkedAt: string;
  fileModifiedAt: string;
  title: string;
  contentSha256: string;
  // Null when the text is the same as the previous snapshot.
  newText: string | null;
  revisionRef: string | null;
  events: ActivityEvent[];
  pausedFrom: string | null;
}): Promise<void> {
  const { error } = await createSupabaseAdminClient().rpc("record_snapshot_check", {
    p_linked_item_id: input.itemId,
    p_expected_modified_at: input.expectedModifiedAt,
    p_checked_at: input.checkedAt,
    p_file_modified_at: input.fileModifiedAt,
    p_title: input.title,
    p_content_sha256: input.contentSha256,
    p_content_gz: input.newText === null ? null : encodeContent(input.newText),
    p_revision_ref: input.revisionRef,
    p_events: input.events.map((event) => ({
      user_id: event.userId,
      email: event.email,
      type: event.type,
      occurred_at: event.occurredAt,
      size: event.size,
    })),
    p_paused_from: input.pausedFrom,
  });
  if (error) throw new Error(`Could not save the snapshot check: ${error.message}`);
}

export async function recordTrackingFailure(itemId: string, reason: string): Promise<void> {
  const { error } = await createSupabaseAdminClient().rpc("record_tracking_failure", {
    p_linked_item_id: itemId,
    p_reason: reason,
  });
  if (error) throw new Error(`Could not record the tracking gap: ${error.message}`);
}

// Lowercased email -> user id, for matching Google's editors to members.
export async function loadMemberEmails(projectId: string): Promise<Map<string, string>> {
  const { data, error } = await createSupabaseAdminClient()
    .from("members")
    .select("user_id, profile:profiles(school_email)")
    .eq("project_id", projectId)
    .not("user_id", "is", null)
    .returns<{ user_id: string; profile: { school_email: string } | null }[]>();

  if (error) throw new Error(`Could not load member emails: ${error.message}`);

  const members = new Map<string, string>();
  for (const row of data ?? []) {
    if (row.profile?.school_email) members.set(row.profile.school_email.toLowerCase(), row.user_id);
  }
  return members;
}

// Raw text is only kept until 30 days after submission (SPEC section 9).
export async function deleteExpiredSnapshots(now: Date): Promise<void> {
  const { error } = await createSupabaseAdminClient()
    .from("snapshots")
    .delete()
    .lt("delete_after", now.toISOString());
  if (error) throw new Error(`Could not delete expired snapshots: ${error.message}`);
}

// Postgres bytea travels through the API as "\x" followed by hex.
export function encodeContent(text: string): string {
  return `\\x${gzipSync(Buffer.from(text, "utf8")).toString("hex")}`;
}

export function decodeContent(value: string): string {
  return gunzipSync(Buffer.from(value.replace(/^\\x/, ""), "hex")).toString("utf8");
}
