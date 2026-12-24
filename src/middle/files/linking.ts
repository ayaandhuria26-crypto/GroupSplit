import "server-only";
import { insertLinkedFile, takeOverLinkedFile } from "@/backend/files/queries";
import {
  getFreshAccessToken,
  GoogleNotConnectedError,
  GoogleReconnectRequiredError,
} from "@/backend/google/accessToken";
import { createDriveFile, DriveApiError, getDriveFileInfo, type DriveFileInfo } from "@/backend/google/driveFiles";
import { createSupabaseAdminClient } from "@/backend/supabase/admin";
import { gapReasonForDriveError } from "@/middle/snapshots/changes";
import {
  actionProblemMessage,
  checkLinkable,
  mimeTypeFor,
  openInGoogleUrl,
  type ActionProblem,
  type FileKind,
  type FileProblem,
} from "./rules";

// Linking files and making new ones. The callers (actions.ts) have already
// checked that the user is a member of the project.

export type Failure = { ok: false; problem: ActionProblem; message: string };

export type LinkFilesResult =
  | { ok: true; files: { id: string; title: string | null; problem: FileProblem | null }[] }
  | Failure;

export type NewFile = { id: string; title: string; openUrl: string };

export type NewFileResult =
  // Made in Google Drive; "not_linked" means only the second step failed.
  | { outcome: "linked" | "not_linked"; file: NewFile }
  | { outcome: "not_made"; problem: ActionProblem; message: string };

export function failure(problem: ActionProblem): Failure {
  return { ok: false, problem, message: actionProblemMessage(problem) };
}

// A short-lived key to the person's own Google files, or why there isn't one.
export async function googleAccess(userId: string): Promise<{ ok: true; accessToken: string } | Failure> {
  try {
    const { accessToken } = await getFreshAccessToken(userId);
    return { ok: true, accessToken };
  } catch (error) {
    if (error instanceof GoogleNotConnectedError) return failure("not_connected");
    if (error instanceof GoogleReconnectRequiredError) return failure("reconnect");
    logError("Getting Google access failed", error);
    return failure("unavailable");
  }
}

export async function linkFiles(projectId: string, userId: string, fileIds: string[]): Promise<LinkFilesResult> {
  const access = await googleAccess(userId);
  if (!access.ok) return access;

  try {
    const files = await Promise.all(
      fileIds.map(async (id) => ({ id, ...(await linkFile(access.accessToken, projectId, userId, id)) })),
    );
    return { ok: true, files };
  } catch (error) {
    if (isTurnedAway(error)) return failure("reconnect");
    throw error;
  }
}

async function linkFile(
  accessToken: string,
  projectId: string,
  userId: string,
  fileId: string,
): Promise<{ title: string | null; problem: FileProblem | null }> {
  let file: DriveFileInfo;
  try {
    file = await getDriveFileInfo(accessToken, fileId);
  } catch (error) {
    // Not about this file: Google no longer accepts the connection.
    if (isTurnedAway(error)) throw error;
    return { title: null, problem: lookupProblem(error) };
  }
  return { title: file.name, problem: await saveLink(projectId, userId, file) };
}

export async function makeFile(
  projectId: string,
  userId: string,
  kind: FileKind,
  name: string,
): Promise<NewFileResult> {
  const access = await googleAccess(userId);
  if (!access.ok) return notMade(access.problem);

  let made: DriveFileInfo;
  try {
    made = await createDriveFile(access.accessToken, { name, mimeType: mimeTypeFor(kind) });
  } catch (error) {
    logError("Making a Google file failed", error);
    return notMade(createProblem(error));
  }

  const problem = await saveLink(projectId, userId, made);
  return {
    outcome: problem ? "not_linked" : "linked",
    file: { id: made.id, title: made.name, openUrl: openInGoogleUrl(kind, made.id) },
  };
}

function notMade(problem: ActionProblem): NewFileResult {
  return { outcome: "not_made", problem, message: actionProblemMessage(problem) };
}

// The same checks for picked and newly made files.
async function saveLink(projectId: string, userId: string, file: DriveFileInfo): Promise<FileProblem | null> {
  const refusal = checkLinkable(file);
  if (refusal) return refusal;

  try {
    const admin = createSupabaseAdminClient();
    const added = await insertLinkedFile(admin, {
      projectId,
      externalId: file.id,
      title: file.name,
      mimeType: file.mimeType,
      linkedBy: userId,
    });
    if (added) return null;

    const tookOver = await takeOverLinkedFile(admin, { projectId, externalId: file.id, newLinker: userId });
    return tookOver ? null : "already_linked";
  } catch (error) {
    logError("Saving a link failed", error);
    return "unavailable";
  }
}

function isTurnedAway(error: unknown): boolean {
  return error instanceof DriveApiError && error.status === 401;
}

function lookupProblem(error: unknown): FileProblem {
  if (error instanceof DriveApiError && gapReasonForDriveError(error.status, error.reason) === "file_unavailable") {
    return "not_found";
  }
  logError("Checking a file with Google failed", error);
  return "unavailable";
}

function createProblem(error: unknown): ActionProblem {
  // No answer, or trouble on Google's side: the file may exist all the same.
  if (!(error instanceof DriveApiError) || error.status >= 500) return "no_answer";
  if (error.status === 401) return "reconnect";
  if (error.reason === "storageQuotaExceeded") return "storage_full";
  const tooManyRequests = error.status === 429 || /ratelimit|dailylimit/i.test(error.reason ?? "");
  return tooManyRequests ? "unavailable" : "refused";
}

function logError(what: string, error: unknown): void {
  console.error(`${what}:`, error instanceof Error ? error.message : "unknown error");
}
