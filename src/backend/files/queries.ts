import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Reads take the caller's client, so row-level security decides what they see.
// Writes to linked_items take the admin client: there is no insert or delete
// policy on that table, because linking must pass server-side Google checks.

export type LinkedFile = {
  id: string;
  externalId: string;
  title: string | null;
  mimeType: string | null;
  linkedBy: string | null;
  linkedByName: string | null;
  linkedAt: string;
};

export type ProjectAccess = {
  projectId: string;
  projectName: string;
  isMember: boolean;
  isCreator: boolean;
};

export class FilesQueryError extends Error {
  readonly code: string | undefined;

  constructor(message: string, code?: string) {
    super(message);
    this.name = "FilesQueryError";
    this.code = code;
  }
}

type PostgrestLikeError = { message: string; code?: string };

function fail(context: string, error: PostgrestLikeError): never {
  throw new FilesQueryError(`${context}: ${error.message}`, error.code);
}

type AccessRow = {
  id: string;
  name: string;
  created_by: string | null;
  members: { user_id: string | null; joined_at: string | null }[];
};

// Null when the project doesn't exist or the caller can't see it.
export async function findProjectAccess(
  supabase: SupabaseClient,
  projectId: string,
  userId: string,
): Promise<ProjectAccess | null> {
  const { data, error } = await supabase
    .from("projects")
    .select("id, name, created_by, members(user_id, joined_at)")
    .eq("id", projectId)
    .maybeSingle<AccessRow>();

  if (error) fail("findProjectAccess", error);
  if (!data) return null;

  const isMember = data.members.some((member) => member.user_id === userId && member.joined_at !== null);
  return {
    projectId: data.id,
    projectName: data.name,
    isMember,
    isCreator: isMember && data.created_by === userId,
  };
}

type LinkedFileRow = {
  id: string;
  external_id: string;
  title: string | null;
  mime_type: string | null;
  linked_by: string | null;
  linked_at: string;
  linker: { name: string } | null;
};

export async function listLinkedFiles(supabase: SupabaseClient, projectId: string): Promise<LinkedFile[]> {
  const { data, error } = await supabase
    .from("linked_items")
    .select("id, external_id, title, mime_type, linked_by, linked_at, linker:profiles!linked_items_linked_by_fkey(name)")
    .eq("project_id", projectId)
    .eq("provider", "google")
    .order("linked_at", { ascending: false })
    .returns<LinkedFileRow[]>();

  if (error) fail("listLinkedFiles", error);

  return (data ?? []).map((row) => ({
    id: row.id,
    externalId: row.external_id,
    title: row.title,
    mimeType: row.mime_type,
    linkedBy: row.linked_by,
    linkedByName: row.linker?.name ?? null,
    linkedAt: row.linked_at,
  }));
}

export async function insertLinkedFile(
  admin: SupabaseClient,
  input: { projectId: string; externalId: string; title: string; mimeType: string; linkedBy: string },
): Promise<void> {
  const { error } = await admin.from("linked_items").insert({
    project_id: input.projectId,
    provider: "google",
    external_id: input.externalId,
    title: input.title,
    mime_type: input.mimeType,
    linked_by: input.linkedBy,
  });

  if (error) fail("insertLinkedFile", error);
}

export async function findLinkedFile(
  admin: SupabaseClient,
  projectId: string,
  linkId: string,
): Promise<{ id: string; linkedBy: string | null } | null> {
  const { data, error } = await admin
    .from("linked_items")
    .select("id, linked_by")
    .eq("id", linkId)
    .eq("project_id", projectId)
    .maybeSingle<{ id: string; linked_by: string | null }>();

  if (error) fail("findLinkedFile", error);
  return data ? { id: data.id, linkedBy: data.linked_by } : null;
}

// Snapshots and activity rows cascade when a link is deleted, so a link with
// tracked edits must stay: unlinking would erase the record of who did what.
// The first snapshot and its "before_tracking" rows don't count, so a file
// picked by mistake can still be removed.
export async function hasTrackedHistory(admin: SupabaseClient, linkId: string): Promise<boolean> {
  const { count, error } = await admin
    .from("activity_events")
    .select("id", { count: "exact", head: true })
    .eq("linked_item_id", linkId)
    .neq("type", "before_tracking");

  if (error) fail("hasTrackedHistory", error);
  return (count ?? 0) > 0;
}

export type FileTracking = {
  lastCheckedAt: string | null;
  // The gap still open right now, if any.
  openGapReason: string | null;
  gaps: { from: string; to: string | null; reason: string }[];
};

export async function listFileTracking(
  supabase: SupabaseClient,
  projectId: string,
): Promise<Map<string, FileTracking>> {
  const [states, gaps] = await Promise.all([
    supabase
      .from("tracking_state")
      .select("linked_item_id, last_success_at")
      .eq("project_id", projectId)
      .returns<{ linked_item_id: string; last_success_at: string | null }[]>(),
    supabase
      .from("tracking_gaps")
      .select("linked_item_id, gap_from, gap_to, reason")
      .eq("project_id", projectId)
      .order("gap_from", { ascending: false })
      .returns<{ linked_item_id: string; gap_from: string; gap_to: string | null; reason: string }[]>(),
  ]);

  if (states.error) fail("listFileTracking", states.error);
  if (gaps.error) fail("listFileTracking", gaps.error);

  const tracking = new Map<string, FileTracking>();
  const entry = (id: string): FileTracking => {
    const existing = tracking.get(id);
    if (existing) return existing;
    const created: FileTracking = { lastCheckedAt: null, openGapReason: null, gaps: [] };
    tracking.set(id, created);
    return created;
  };

  for (const state of states.data ?? []) entry(state.linked_item_id).lastCheckedAt = state.last_success_at;
  for (const gap of gaps.data ?? []) {
    const file = entry(gap.linked_item_id);
    file.gaps.push({ from: gap.gap_from, to: gap.gap_to, reason: gap.reason });
    if (gap.gap_to === null) file.openGapReason = gap.reason;
  }
  return tracking;
}

export async function deleteLinkedFile(admin: SupabaseClient, projectId: string, linkId: string): Promise<void> {
  const { error } = await admin.from("linked_items").delete().eq("id", linkId).eq("project_id", projectId);
  if (error) fail("deleteLinkedFile", error);
}
