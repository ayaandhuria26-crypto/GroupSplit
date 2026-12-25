import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createDownloadUrl } from "@/backend/storage/files";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { listUploads } from "@/backend/uploads/queries";
import { requireUser } from "@/middle/auth/session";
import { isUuid } from "@/middle/projects/validation";
import { fileName } from "@/middle/storage/fileName";
import { extensionOf, isPicture } from "@/middle/storage/limits";

export function uploadsPath(projectId: string): string {
  return `/projects/${projectId}/files/uploads`;
}

// An address that works for a minute. Null when there is no such upload, or
// when it isn't theirs to see.
export async function uploadUrl(projectId: string, uploadId: string): Promise<string | null> {
  await requireUser(`/projects/${projectId}/files`);
  return findUploadUrl(await createSupabaseServerClient(), projectId, uploadId);
}

export async function findUploadUrl(client: SupabaseClient, projectId: string, uploadId: string): Promise<string | null> {
  if (!isUuid(projectId) || !isUuid(uploadId)) return null;
  const upload = (await listUploads(client, projectId)).find(({ id }) => id === uploadId);
  if (!upload) return null;
  const name = isPicture(upload.mimeType) ? null : fileName(upload.title, extensionOf(upload.mimeType));
  return createDownloadUrl(upload.storedFileId, name);
}
