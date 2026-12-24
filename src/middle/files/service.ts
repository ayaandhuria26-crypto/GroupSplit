import "server-only";
import {
  findProjectAccess,
  listFilesLinkedBy,
  listFilesWithHistory,
  listFileTracking,
  listLinkedFiles,
  type LinkedFile,
} from "@/backend/files/queries";
import { createSupabaseAdminClient } from "@/backend/supabase/admin";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { requireUser } from "@/middle/auth/session";
import { loadDriveView, type DriveView } from "@/middle/google/driveConnection";
import { isUuid } from "@/middle/projects/validation";
import { canUnlink, fileKind, fileKindLabel, openInGoogleUrl, type FileKind } from "./rules";
import { fileStatus, pastGapText, type FileStatus, type Linker } from "./tracking";

export type LinkedFileView = {
  id: string;
  title: string;
  kind: FileKind | null;
  kindLabel: string;
  openUrl: string;
  linker: Linker;
  linkedAt: string;
  status: FileStatus;
  pastGaps: { from: string; text: string }[];
  // Null when this person isn't allowed to unlink the file.
  unlink: "possible" | "has_history" | null;
};

export type FilesPageData = {
  projectId: string;
  projectName: string;
  drive: DriveView;
  connectHref: string;
  files: LinkedFileView[];
};

export function filesPath(projectId: string): string {
  return `/projects/${projectId}/files`;
}

export function connectDriveHref(projectId: string): string {
  return `/api/google/connect?next=${encodeURIComponent(filesPath(projectId))}`;
}

// Null means "not found, not visible, or not a member": the page shows one 404
// for all three. Teachers can see linked files on the project home later, but
// linking is for group members only.
export async function loadFilesPage(projectId: string): Promise<FilesPageData | null> {
  const user = await requireUser(filesPath(projectId));
  if (!isUuid(projectId)) return null;

  const supabase = await createSupabaseServerClient();
  const access = await findProjectAccess(supabase, projectId, user.id);
  if (!access?.isMember) return null;

  const [links, tracking, withHistory, drive] = await Promise.all([
    listLinkedFiles(supabase, projectId),
    listFileTracking(supabase, projectId),
    filesWithHistory(projectId),
    loadDriveView(user.id),
  ]);

  const files = links.map((file): LinkedFileView => {
    const kind = fileKind(file.mimeType);
    const { lastCheckedAt = null, gaps = [] } = tracking.get(file.id) ?? {};
    const linker = linkerOf(file, user.id, access.memberIds);
    const mayUnlink = canUnlink({ viewerId: user.id, linkedBy: file.linkedBy, isCreator: access.isCreator });
    return {
      id: file.id,
      title: file.title ?? "Untitled file",
      kind,
      kindLabel: fileKindLabel(kind),
      openUrl: openInGoogleUrl(kind, file.externalId),
      linker,
      linkedAt: file.linkedAt,
      status: fileStatus({
        linkedAt: file.linkedAt,
        linkedBy: file.linkedBy,
        linker,
        lastCheckedAt,
        openGap: gaps.find((gap) => gap.to === null) ?? null,
      }),
      pastGaps: gaps.flatMap(({ from, to, reason }) => (to ? [{ from, text: pastGapText({ from, to, reason }) }] : [])),
      unlink: mayUnlink ? (withHistory.has(file.id) ? "has_history" : "possible") : null,
    };
  });

  // Files that need someone come first; the rest stay newest first.
  const needsSomeone = (file: LinkedFileView) => file.status.tone === "problem";
  return {
    projectId,
    projectName: access.projectName,
    drive,
    connectHref: connectDriveHref(projectId),
    files: [...files.filter(needsSomeone), ...files.filter((file) => !needsSomeone(file))],
  };
}

export type OwnFileView = { id: string; title: string; projectName: string; href: string };

// The files that depend on this person's Google connection. Null when they
// couldn't be loaded, so the Connectors page can leave them out.
export async function loadOwnFiles(userId: string): Promise<OwnFileView[] | null> {
  try {
    const files = await listFilesLinkedBy(await createSupabaseServerClient(), userId);
    return files.map(({ id, title, projectId, projectName }) => ({
      id,
      title: title ?? "Untitled file",
      projectName,
      href: filesPath(projectId),
    }));
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Loading own files failed");
    return null;
  }
}

function linkerOf(file: LinkedFile, viewerId: string, memberIds: string[]): Linker {
  if (file.linkedBy === viewerId) return { who: "viewer" };
  if (file.linkedBy === null || !memberIds.includes(file.linkedBy)) return { who: "former member" };
  return { who: "teammate", name: file.linkedByName ?? "A teammate" };
}

// Students can't read each other's activity, so this asks as the server, and
// only whether a file has any. Without an answer the page still works: the
// unlink action checks again before it deletes anything.
async function filesWithHistory(projectId: string): Promise<Set<string>> {
  try {
    return await listFilesWithHistory(createSupabaseAdminClient(), projectId);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Checking file history failed");
    return new Set();
  }
}
