import "server-only";
import { findProjectAccess, listLinkedFiles } from "@/backend/files/queries";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { requireUser } from "@/middle/auth/session";
import { hasDriveConnection } from "@/middle/google/driveConnection";
import { isUuid } from "@/middle/projects/validation";
import { canUnlink, fileKind, fileKindLabel, openInGoogleUrl, type FileKind } from "./rules";

export type LinkedFileView = {
  id: string;
  title: string;
  kind: FileKind | null;
  kindLabel: string;
  openUrl: string;
  linkedByName: string | null;
  linkedByViewer: boolean;
  linkedAt: string;
  canUnlink: boolean;
};

export type FilesPageData = {
  projectId: string;
  projectName: string;
  driveConnected: boolean;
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

  const [files, driveConnected] = await Promise.all([
    listLinkedFiles(supabase, projectId),
    hasDriveConnection(user.id),
  ]);

  return {
    projectId,
    projectName: access.projectName,
    driveConnected,
    connectHref: connectDriveHref(projectId),
    files: files.map((file) => {
      const kind = fileKind(file.mimeType);
      return {
        id: file.id,
        title: file.title ?? "Untitled file",
        kind,
        kindLabel: fileKindLabel(kind),
        openUrl: openInGoogleUrl(kind, file.externalId),
        linkedByName: file.linkedByName,
        linkedByViewer: file.linkedBy === user.id,
        linkedAt: file.linkedAt,
        canUnlink: canUnlink({ viewerId: user.id, linkedBy: file.linkedBy, isCreator: access.isCreator }),
      };
    }),
  };
}
