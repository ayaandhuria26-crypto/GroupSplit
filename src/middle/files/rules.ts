// Pure rules for linking files. No I/O, so they're easy to test.

export type FileKind = "document" | "presentation";

const KIND_BY_MIME_TYPE: Record<string, FileKind> = {
  "application/vnd.google-apps.document": "document",
  "application/vnd.google-apps.presentation": "presentation",
};

const KIND_LABELS: Record<FileKind, string> = {
  document: "Google Doc",
  presentation: "Google Slides",
};

export function fileKind(mimeType: string | null | undefined): FileKind | null {
  return (mimeType && KIND_BY_MIME_TYPE[mimeType]) || null;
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

// Drive ids are URL-safe base64-ish strings. Anything else never reaches Google.
const DRIVE_ID_PATTERN = /^[A-Za-z0-9_-]{10,200}$/;

export function isValidDriveFileId(value: unknown): value is string {
  return typeof value === "string" && DRIVE_ID_PATTERN.test(value);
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

export type LinkFailure =
  | LinkRefusal
  | "not_member"
  | "not_connected"
  | "reconnect"
  | "not_found"
  | "already_linked"
  | "invalid_file"
  | "unavailable";

const FAILURE_MESSAGES: Record<LinkFailure, string> = {
  unsupported_type: "Only Google Docs and Google Slides can be linked for now.",
  trashed: "That file is in the trash. Restore it in Google Drive first.",
  cannot_edit:
    "You can only view that file. Ask its owner to give you edit access, then link it again. GroupSplit needs edit access to read the file's history.",
  cannot_read_history:
    "Google won't share that file's version history with your account. Ask the owner to give you edit access.",
  not_member: "Only members of this project can link files to it.",
  not_connected: "Connect Google Drive first, then link your file.",
  reconnect: "Your Google Drive connection has expired. Reconnect Google Drive and try again.",
  not_found: "GroupSplit couldn't open that file. Pick it again from the list.",
  already_linked: "That file is already linked to this project.",
  invalid_file: "That didn't look like a Google file. Please pick it again.",
  unavailable: "Something went wrong on our side. Please try again in a moment.",
};

export function linkFailureMessage(reason: LinkFailure): string {
  return FAILURE_MESSAGES[reason];
}

export type UnlinkFailure = "not_allowed" | "has_history" | "not_found" | "unavailable";

const UNLINK_MESSAGES: Record<UnlinkFailure, string> = {
  not_allowed: "Only the person who linked a file, or the project creator, can unlink it.",
  has_history:
    "This file already has tracked history, so it stays linked. Removing it would erase the record of everyone's work.",
  not_found: "That file isn't linked to this project anymore.",
  unavailable: "Something went wrong on our side. Please try again in a moment.",
};

export function unlinkFailureMessage(reason: UnlinkFailure): string {
  return UNLINK_MESSAGES[reason];
}

export function isUnlinkFailure(value: unknown): value is UnlinkFailure {
  return typeof value === "string" && value in UNLINK_MESSAGES;
}
