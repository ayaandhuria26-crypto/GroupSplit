import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ProjectQueryError } from "../projects/queries";
import { createSupabaseAdminClient } from "../supabase/admin";

// Work that isn't in a Google file: photos, scans and PDFs. The files
// themselves are in backend/storage.

export type Upload = {
  id: string;
  projectId: string;
  userId: string;
  storedFileId: string;
  title: string;
  about: string;
  mimeType: string;
  createdAt: string;
};

type UploadRow = {
  id: string;
  project_id: string;
  user_id: string;
  stored_file_id: string;
  title: string;
  about: string;
  mime_type: string;
  created_at: string;
};

function fail(context: string, error: { message: string; code?: string }): never {
  throw new ProjectQueryError(`${context}: ${error.message}`, error.code);
}

// Newest first. With the caller's client the database only gives them out to
// the group and its teacher. With the server's own client, the caller must have
// checked who is asking.
export async function listUploads(client: SupabaseClient, projectId: string): Promise<Upload[]> {
  const { data, error } = await client
    .from("uploads")
    .select("id, project_id, user_id, stored_file_id, title, about, mime_type, created_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .returns<UploadRow[]>();

  if (error) fail("listUploads", error);
  return (data ?? []).map((row) => ({
    id: row.id,
    projectId: row.project_id,
    userId: row.user_id,
    storedFileId: row.stored_file_id,
    title: row.title,
    about: row.about,
    mimeType: row.mime_type,
    createdAt: row.created_at,
  }));
}

export async function addUpload(upload: Omit<Upload, "id" | "createdAt">): Promise<void> {
  const { error } = await createSupabaseAdminClient().from("uploads").insert({
    project_id: upload.projectId,
    user_id: upload.userId,
    stored_file_id: upload.storedFileId,
    title: upload.title,
    about: upload.about,
    mime_type: upload.mimeType,
  });
  if (error) fail("addUpload", error);
}
