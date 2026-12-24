import "server-only";
import { setTimeout as pause } from "node:timers/promises";
import type { SupabaseClient } from "@supabase/supabase-js";
import { textPdf } from "@/backend/demo/textPdf";
import { listLinkedFiles } from "@/backend/files/queries";
import { getFreshAccessToken, GoogleNotConnectedError } from "@/backend/google/accessToken";
import { exportPdf, hasOpenSuggestions } from "@/backend/google/driveHistory";
import { loadLatestSnapshotText, loadProjectItems, type SnapshotItem } from "@/backend/snapshots/store";
import { fileKind, linkedFileUrl, type FileKind } from "@/middle/files/rules";
import type { GapReason } from "@/middle/snapshots/changes";
import { gapReason, takeLastCopy } from "@/middle/snapshots/checkFile";

export type FinalFile = SnapshotItem & { title: string; kind: FileKind | null; openUrl: string | null };

// Oldest first, like in the report.
export async function loadFinalFiles(supabase: SupabaseClient, projectId: string): Promise<FinalFile[]> {
  const [items, links] = await Promise.all([loadProjectItems(projectId), listLinkedFiles(supabase, projectId)]);
  const itemsById = new Map(items.map((item) => [item.id, item]));

  return links.toReversed().flatMap(({ id, title, mimeType, externalId }) => {
    const item = itemsById.get(id);
    const kind = fileKind(mimeType);
    return item ? [{ ...item, title: title ?? "Untitled file", kind, openUrl: linkedFileUrl(kind, externalId) }] : [];
  });
}

// What turning in needs from the place where the files are.
export type FileSource = {
  // Answers why nobody can open the file any more, or null when all is well.
  takeLastCopy(file: FinalFile): Promise<GapReason | null>;
  hasSuggestions(file: FinalFile): Promise<boolean>;
  makePdf(file: FinalFile): Promise<Uint8Array>;
};

const SECOND_TRY_AFTER_MS = 1_500;

export const googleFiles: FileSource = {
  takeLastCopy,

  async hasSuggestions(file) {
    // Slides have no suggestions.
    return file.kind === "document" && hasOpenSuggestions(await accessTo(file), file.fileId);
  },

  async makePdf(file) {
    const accessToken = await accessTo(file);
    try {
      return await exportPdf(accessToken, file.fileId);
    } catch (error) {
      // Google is often only busy for a moment. A file that takes it too long
      // would take too long again.
      if (gapReason(error) || isTimeout(error)) throw error;
      await pause(SECOND_TRY_AFTER_MS);
      return exportPdf(accessToken, file.fileId);
    }
  },
};

// A demo project has no files at Google, only the copies that were made up for it.
export const demoFiles: FileSource = {
  takeLastCopy: async () => null,
  hasSuggestions: async () => false,
  makePdf: async (file) => textPdf(file.title, (await loadLatestSnapshotText(file.id)) ?? ""),
};

// Google opens a file only for the person who linked it.
async function accessTo({ linkedBy }: FinalFile): Promise<string> {
  if (!linkedBy) throw new GoogleNotConnectedError();
  return (await getFreshAccessToken(linkedBy)).accessToken;
}

function isTimeout(error: unknown): boolean {
  return error instanceof DOMException && error.name === "TimeoutError";
}
