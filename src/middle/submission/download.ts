import "server-only";
import { createDownloadUrl, findStoredFile } from "@/backend/storage/files";
import { createSupabaseAdminClient } from "@/backend/supabase/admin";
import { fileName } from "@/middle/storage/fileName";
import { findUploadUrl } from "@/middle/uploads/open";
import { findByLink } from "./teacherLink";

// The address where one PDF of a turned-in project can be downloaded during the
// next minute. Null when the link is wrong, when the group took the project
// back, and for every file that isn't one of its PDFs. The browser can also show
// the PDF instead of saving it.
export async function pdfDownloadUrl(token: string, fileId: string, isDownload = true): Promise<string | null> {
  const submission = await findByLink(token);
  if (!submission || submission.takenBackAt) return null;

  const file = submission.files.find(({ id }) => id === fileId);
  const stored = file?.storedFileId ? await findStoredFile(file.storedFileId) : null;
  if (!file || stored?.projectId !== submission.projectId) return null;

  return createDownloadUrl(stored.id, isDownload ? pdfName(file.title) : null);
}

// The same for a photo or file that the group added themselves.
export async function teacherUploadUrl(token: string, uploadId: string): Promise<string | null> {
  const submission = await findByLink(token);
  if (!submission || submission.takenBackAt) return null;
  return findUploadUrl(createSupabaseAdminClient(), submission.projectId, uploadId);
}

export function pdfName(title: string): string {
  return fileName(title, "pdf");
}
