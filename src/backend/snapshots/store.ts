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

type ProjectItemRow = {
  id: string;
  external_id: string;
  linked_by: string | null;
  tracking: { last_success_at: string | null; file_modified_at: string | null; content_sha256: string | null } | null;
};

// All linked files of one project, for the last look at them before it is turned in.
export async function loadProjectItems(projectId: string): Promise<SnapshotItem[]> {
  const admin = createSupabaseAdminClient();
  const [items, members] = await Promise.all([
    admin
      .from("linked_items")
      .select("id, external_id, linked_by, tracking:tracking_state(last_success_at, file_modified_at, content_sha256)")
      .eq("project_id", projectId)
      .eq("provider", "google")
      .returns<ProjectItemRow[]>(),
    admin
      .from("members")
      .select("user_id")
      .eq("project_id", projectId)
      .not("joined_at", "is", null)
      .returns<{ user_id: string }[]>(),
  ]);
  if (items.error) throw new Error(`Could not load the linked files: ${items.error.message}`);
  if (members.error) throw new Error(`Could not load the members: ${members.error.message}`);
  const rows = items.data ?? [];

  // A file that was linked a moment ago has no row yet to write the check into.
  const neverChecked = rows.filter(({ tracking }) => tracking === null);
  if (neverChecked.length > 0) {
    const { error } = await admin.from("tracking_state").upsert(
      neverChecked.map(({ id }) => ({ linked_item_id: id, project_id: projectId })),
      { onConflict: "linked_item_id", ignoreDuplicates: true },
    );
    if (error) throw new Error(`Could not prepare the check: ${error.message}`);
  }

  const joined = new Set((members.data ?? []).map((member) => member.user_id));
  return rows.map(({ id, external_id, linked_by, tracking }) => ({
    id,
    projectId,
    fileId: external_id,
    // Nobody's Google access is used after they left the project.
    linkedBy: linked_by !== null && joined.has(linked_by) ? linked_by : null,
    lastSuccessAt: tracking?.last_success_at ?? null,
    fileModifiedAt: tracking?.file_modified_at ?? null,
    contentSha256: tracking?.content_sha256 ?? null,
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

// False when nothing was saved, because another check was faster or the file isn't
// tracked any more.
export async function recordSnapshotCheck(input: {
  itemId: string;
  // The file time this check started from. The database compares it.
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
}): Promise<boolean> {
  const { data, error } = await createSupabaseAdminClient().rpc("record_snapshot_check", {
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
  return data === true;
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
export async function deleteExpiredCopies(): Promise<void> {
  const { error } = await createSupabaseAdminClient().rpc("delete_expired_copies");
  if (error) throw new Error(`Could not delete expired copies: ${error.message}`);
}

// Postgres bytea travels through the API as "\x" followed by hex.
export function encodeContent(text: string): string {
  return `\\x${gzipSync(Buffer.from(text, "utf8")).toString("hex")}`;
}

export function decodeContent(value: string): string {
  return gunzipSync(Buffer.from(value.replace(/^\\x/, ""), "hex")).toString("utf8");
}
