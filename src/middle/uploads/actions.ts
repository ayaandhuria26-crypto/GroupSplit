"use server";

import { findProjectAccess } from "@/backend/files/queries";
import { QuotaExceededError, removeStoredFile, storeFile } from "@/backend/storage/files";
import { addUpload, listUploads } from "@/backend/uploads/queries";
import { changeProject, field, typedText } from "@/middle/projects/change";
import { checkUpload, isPicture, USER_QUOTA_BYTES } from "@/middle/storage/limits";
import { saysWhereItWasTaken } from "@/middle/storage/photoPlace";
import { ABOUT_MAX, DEMO, FULL, HAS_PLACE, NO_ABOUT, NO_FILE, REFUSALS, TITLE_MAX, TOO_LONG } from "./messages";

export type UploadState = { ok: boolean; message: string; typed?: { title: string; about: string }; at: number };

export async function uploadAction(_previous: UploadState | null, formData: FormData): Promise<UploadState> {
  const file = formData.get("file");
  const typed = { title: typedText(formData, "title"), about: typedText(formData, "about") };

  const error = await changeProject(formData, async ({ supabase, project, userId }) => {
    if (!(file instanceof File) || file.size === 0) return NO_FILE;
    if (typed.about === "") return NO_ABOUT;
    const title = typed.title || file.name.replace(/\.[^.]+$/, "") || "Upload";
    if (title.length > TITLE_MAX || typed.about.length > ABOUT_MAX) return TOO_LONG;

    const body = new Uint8Array(await file.arrayBuffer());
    const refusal = checkUpload({ type: file.type, body });
    if (refusal) return REFUSALS[refusal];
    // The page takes that out of a photo, but not every browser can.
    if (isPicture(file.type) && saysWhereItWasTaken(body)) return HAS_PLACE;
    if ((await findProjectAccess(supabase, project.id, userId))?.isDemo) return DEMO;

    let storedFileId: string;
    try {
      storedFileId = await storeFile({ userId, projectId: project.id, body, contentType: file.type, quotaBytes: USER_QUOTA_BYTES });
    } catch (problem) {
      if (problem instanceof QuotaExceededError) return FULL;
      throw problem;
    }
    try {
      await addUpload({ projectId: project.id, userId, storedFileId, title, about: typed.about, mimeType: file.type });
    } catch (problem) {
      // Without its row nobody could ever find the file again.
      await removeStoredFile(storedFileId);
      throw problem;
    }
    return null;
  });

  if (error) return { ok: false, message: error, typed, at: Date.now() };
  return { ok: true, message: "Uploaded.", at: Date.now() };
}

export async function deleteUploadAction(_previous: UploadState | null, formData: FormData): Promise<UploadState> {
  const error = await changeProject(formData, async ({ supabase, project, userId }) => {
    const upload = (await listUploads(supabase, project.id)).find(({ id }) => id === field(formData, "uploadId"));
    // Its row goes together with the file.
    if (upload?.userId === userId) await removeStoredFile(upload.storedFileId);
    return null;
  });
  return { ok: !error, message: error ?? "Your upload was deleted.", at: Date.now() };
}
