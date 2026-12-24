import type { ProjectStatus } from "@/backend/projects/queries";
import { isDemoFileId } from "@/middle/demo/fileIds";
import { TAKE_BACK } from "@/middle/projects/closed";

// Pure rules for linking files. No I/O, so they're easy to test.

export type FileKind = "document" | "presentation";

const MIME_TYPES: Record<FileKind, string> = {
  document: "application/vnd.google-apps.document",
  presentation: "application/vnd.google-apps.presentation",
};

const KIND_LABELS: Record<FileKind, string> = {
  document: "Google Doc",
  presentation: "Google Slides",
};

export const LINKABLE_MIME_TYPES = Object.values(MIME_TYPES);

export function mimeTypeFor(kind: FileKind): string {
  return MIME_TYPES[kind];
}

export function isFileKind(value: unknown): value is FileKind {
  return value === "document" || value === "presentation";
}

export function fileKind(mimeType: string | null | undefined): FileKind | null {
  if (mimeType === MIME_TYPES.document) return "document";
  if (mimeType === MIME_TYPES.presentation) return "presentation";
  return null;
}

export function fileKindLabel(kind: FileKind | null): string {
  return kind ? KIND_LABELS[kind] : "File";
}

export function openInGoogleUrl(kind: FileKind | null, fileId: string): string {
  const id = encodeURIComponent(fileId);
  if (kind === "document") return `https://docs.google.com/document/d/${id}/edit`;
  if (kind === "presentation") return `https://docs.google.com/presentation/d/${id}/edit`;
  return `https://drive.google.com/file/d/${id}/view`;
}

// Where a linked file opens. Null for the made-up files of a demo, because
// Google doesn't have them.
export function linkedFileUrl(kind: FileKind | null, fileId: string): string | null {
  return isDemoFileId(fileId) ? null : openInGoogleUrl(kind, fileId);
}

// Drive ids are URL-safe base64-ish strings. Anything else never reaches Google.
const DRIVE_ID_PATTERN = /^[A-Za-z0-9_-]{10,200}$/;

export function isValidDriveFileId(value: unknown): value is string {
  return typeof value === "string" && DRIVE_ID_PATTERN.test(value);
}

export const MAX_PICKED_FILES = 10;

// The picked ids without repeats, or null when it isn't a list of Drive ids.
export function pickedFileIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_PICKED_FILES) return null;
  return value.every(isValidDriveFileId) ? [...new Set(value)] : null;
}

export const FILE_NAME_MAX = 200;

export function checkFileName(raw: unknown): { ok: true; name: string } | { ok: false; error: string } {
  const name = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (!name) return { ok: false, error: "Give the file a name first." };
  if (name.length > FILE_NAME_MAX) return { ok: false, error: `Keep the name under ${FILE_NAME_MAX} characters.` };
  return { ok: true, name };
}

export type LinkRefusal = "unsupported_type" | "trashed" | "cannot_edit" | "cannot_read_history";

// Day 1 showed that only editors can read revision history, and history is
// what attribution is built on, so view-only links are refused up front.
export function checkLinkable(file: {
  mimeType: string;
  trashed: boolean;
  canEdit: boolean;
  canReadRevisions: boolean;
}): LinkRefusal | null {
  if (!fileKind(file.mimeType)) return "unsupported_type";
  if (file.trashed) return "trashed";
  if (!file.canEdit) return "cannot_edit";
  if (!file.canReadRevisions) return "cannot_read_history";
  return null;
}

export function canUnlink(options: { viewerId: string; linkedBy: string | null; isCreator: boolean }): boolean {
  return options.isCreator || (options.linkedBy !== null && options.linkedBy === options.viewerId);
}

// Why nobody can link, make or unlink a file here. Null while the project is real and open.
export type ClosedProblem = "turned_in" | "archived" | "demo";

export function closedProblem({ status, isDemo }: { status: ProjectStatus; isDemo: boolean }): ClosedProblem | null {
  if (isDemo) return "demo";
  if (status === "active") return null;
  return status === "submitted" ? "turned_in" : "archived";
}

// Why one file wasn't linked. The words for these are in linkSummary.ts.
export type FileProblem = LinkRefusal | "not_found" | "already_linked" | "unavailable";

// Why nothing could be linked or made at all.
export type ActionProblem =
  | ClosedProblem
  | "not_member"
  | "not_connected"
  | "reconnect"
  | "invalid_file"
  | "storage_full"
  | "refused"
  | "no_answer"
  | "unavailable";

const ACTION_MESSAGES: Record<ActionProblem, string> = {
  turned_in: `Your group turned this project in, so no file was added. ${TAKE_BACK}`,
  archived: "This project is archived, so no file was added.",
  demo: "This is a made-up project, so no file was added.",
  not_member: "Only members of this project can link files to it.",
  not_connected: "Connect Google Drive first, then try again.",
  reconnect: "Your Google Drive connection has ended. Reconnect it, then try again.",
  invalid_file: `That didn’t work. Pick up to ${MAX_PICKED_FILES} Google Docs or Slides, then try again.`,
  storage_full:
    "Your Google storage is full, so Google can’t make a new file. Free up some space in Google Drive, then try again.",
  refused: "Google didn’t make the file. Make it in Google Drive yourself, then link it with “Link a Google file”.",
  no_answer:
    "Google didn’t answer, so we can’t tell if the file was made. Look in your Google Drive before you try again. If it’s there, link it with “Link a Google file”.",
  unavailable: "Something went wrong on our side. Please try again in a moment.",
};

export function actionProblemMessage(problem: ActionProblem): string {
  return ACTION_MESSAGES[problem];
}

export type UnlinkFailure = ClosedProblem | "not_allowed" | "has_history" | "not_found" | "unavailable";

const UNLINK_MESSAGES: Record<UnlinkFailure, string> = {
  turned_in: `Your group turned this project in, so the file stays linked. ${TAKE_BACK}`,
  archived: "This project is archived, so the file stays linked.",
  demo: "This is a made-up project, so its files stay linked.",
  not_allowed: "Only the person who linked a file, or the person who started the project, can unlink it.",
  has_history:
    "This file already has a record of who wrote what, so it stays linked. Unlinking it would erase that for everyone.",
  not_found: "That file isn’t linked to this project anymore.",
  unavailable: "Something went wrong on our side. Please try again in a moment.",
};

export function unlinkFailureMessage(reason: UnlinkFailure): string {
  return UNLINK_MESSAGES[reason];
}

export function isUnlinkFailure(value: unknown): value is UnlinkFailure {
  return typeof value === "string" && Object.hasOwn(UNLINK_MESSAGES, value);
}
