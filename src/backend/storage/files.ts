import "server-only";
import { randomUUID } from "node:crypto";
import { createSupabaseAdminClient } from "../supabase/admin";
import type { StorageProvider, StorageProviderId } from "./provider";
import { supabaseStorage } from "./supabaseStorage";

const PROVIDERS: Partial<Record<StorageProviderId, StorageProvider>> = {
  supabase: supabaseStorage,
};

// Where new files go. Existing files stay readable from wherever they are,
// because each row remembers its own provider.
const DEFAULT_PROVIDER: StorageProviderId = "supabase";

export class QuotaExceededError extends Error {
  constructor() {
    super("The user's storage quota is full");
    this.name = "QuotaExceededError";
  }
}

export type StoredFile = {
  id: string;
  projectId: string | null;
  // Null for the PDFs of a finished project, which belong to the project.
  userId: string | null;
};

type StoredFileRow = {
  id: string;
  project_id: string | null;
  user_id: string | null;
  provider: StorageProviderId;
  object_key: string;
};

export async function storeFile(input: {
  // Null for a file that belongs to the project. It takes up nobody's space, so
  // quotaBytes is then only the limit for this one file.
  userId: string | null;
  projectId: string;
  body: Uint8Array;
  contentType: string;
  quotaBytes: number;
}): Promise<string> {
  const provider = providerFor(DEFAULT_PROVIDER);
  // Random key: nothing about the student or the file name ends up in a URL.
  const key = `${input.projectId}/${randomUUID()}`;

  const { data: id, error } = await createSupabaseAdminClient().rpc("reserve_stored_file", {
    p_user_id: input.userId,
    p_project_id: input.projectId,
    p_provider: provider.id,
    p_object_key: key,
    p_size_bytes: input.body.byteLength,
    p_quota_bytes: input.quotaBytes,
  });
  if (error) throw new Error(`Could not reserve storage: ${error.message}`);
  if (!id) throw new QuotaExceededError();

  try {
    await provider.put(key, input.body, input.contentType);
  } catch (uploadError) {
    // Give the space back, or a failed upload would count against the quota.
    await deleteRow(id as string);
    throw uploadError;
  }
  return id as string;
}

// Callers must check that the person asking is allowed to see the file.
export async function findStoredFile(fileId: string): Promise<StoredFile | null> {
  const row = await loadRow(fileId);
  return row && { id: row.id, projectId: row.project_id, userId: row.user_id };
}

// Without a name the browser shows the file instead of saving it. Only do that
// for pictures.
export async function createDownloadUrl(fileId: string, fileName: string | null, expiresInSeconds = 60): Promise<string | null> {
  const row = await loadRow(fileId);
  if (!row) return null;
  return providerFor(row.provider).createDownloadUrl(row.object_key, { fileName, expiresInSeconds });
}

export async function removeStoredFile(fileId: string): Promise<void> {
  const row = await loadRow(fileId);
  if (!row) return;
  // File first: if this fails, the row stays and the delete can be retried.
  await providerFor(row.provider).remove(row.object_key);
  await deleteRow(row.id);
}

// PDFs that nothing points to any more. In an open project there shouldn't be
// any: it was taken back, or turning it in stopped halfway.
export async function listLeftoverPdfs(storedBefore: Date): Promise<string[]> {
  const { data, error } = await createSupabaseAdminClient()
    .from("stored_files")
    .select("id, projects!inner(status)")
    .is("user_id", null)
    .eq("projects.status", "active")
    .lt("created_at", storedBefore.toISOString())
    .limit(50)
    .returns<{ id: string }[]>();
  if (error) throw new Error(`Could not look for leftover PDFs: ${error.message}`);
  return (data ?? []).map((row) => row.id);
}

export async function storageUsedBytes(userId: string): Promise<number> {
  const { data, error } = await createSupabaseAdminClient()
    .from("stored_files")
    .select("size_bytes")
    .eq("user_id", userId)
    .returns<{ size_bytes: number }[]>();
  if (error) throw new Error(`Could not read storage usage: ${error.message}`);
  return (data ?? []).reduce((total, row) => total + row.size_bytes, 0);
}

function providerFor(id: StorageProviderId): StorageProvider {
  const provider = PROVIDERS[id];
  if (!provider) throw new Error(`Storage provider "${id}" is not set up`);
  return provider;
}

async function loadRow(fileId: string): Promise<StoredFileRow | null> {
  const { data, error } = await createSupabaseAdminClient()
    .from("stored_files")
    .select("id, project_id, user_id, provider, object_key")
    .eq("id", fileId)
    .maybeSingle<StoredFileRow>();
  if (error) throw new Error(`Could not look up the file: ${error.message}`);
  return data;
}

async function deleteRow(fileId: string): Promise<void> {
  const { error } = await createSupabaseAdminClient().from("stored_files").delete().eq("id", fileId);
  if (error) throw new Error(`Could not release storage: ${error.message}`);
}
