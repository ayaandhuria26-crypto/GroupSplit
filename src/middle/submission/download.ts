import "server-only";
import { createDownloadUrl, findStoredFile } from "@/backend/storage/files";
import { findByLink } from "./teacherLink";

// The address where one PDF of a turned-in project can be downloaded during the
// next minute. Null when the link is wrong, when the group took the project
// back, and for every file that isn't one of its PDFs.
export async function pdfDownloadUrl(token: string, fileId: string): Promise<string | null> {
  const submission = await findByLink(token);
  if (!submission || submission.takenBackAt) return null;

  const file = submission.files.find(({ id }) => id === fileId);
  const stored = file?.storedFileId ? await findStoredFile(file.storedFileId) : null;
  if (!file || stored?.projectId !== submission.projectId) return null;

  return createDownloadUrl(stored.id, pdfName(file.title));
}

const LONGEST_NAME = 100;

// "Black Sunday: why?" becomes "Black Sunday why.pdf", because a computer can't
// save a file with those characters in its name.
export function pdfName(title: string): string {
  const allowed = title.replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  // Array.from() keeps an emoji in one piece.
  const name = Array.from(allowed).slice(0, LONGEST_NAME).join("").trim();
  return `${name || "File"}.pdf`;
}
