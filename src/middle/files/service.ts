import "server-only";
import {
  findProjectAccess,
  listFilesLinkedBy,
  listFilesWithHistory,
  listFileTracking,
  listLinkedFiles,
  type LinkedFile,
} from "@/backend/files/queries";
import type { ProjectStatus } from "@/backend/projects/queries";
import { createSupabaseAdminClient } from "@/backend/supabase/admin";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { findTaskProject } from "@/backend/tasks/queries";
import { listTogetherTags } from "@/backend/together/queries";
import { listUploads } from "@/backend/uploads/queries";
import { requireUser } from "@/middle/auth/session";
import { isDemoFileId } from "@/middle/demo/fileIds";
import { loadDriveView, type DriveView } from "@/middle/google/driveConnection";
import { schoolDay } from "@/middle/projects/schoolDay";
import { isUuid } from "@/middle/projects/validation";
import { shortNames } from "@/middle/tasks/names";
import { tagViews, type TagView } from "@/middle/together/view";
import { uploadsPath } from "@/middle/uploads/open";
import { uploadViews, type UploadView } from "@/middle/uploads/view";
import { canUnlink, fileKind, fileKindLabel, linkedFileUrl, type FileKind } from "./rules";
import { fileStatus, gapText, type FileStatus, type Linker } from "./tracking";

export type LinkedFileView = {
  id: string;
  title: string;
  kind: FileKind | null;
  kindLabel: string;
  // Null when there is nothing to open: a file of a demo.
  openUrl: string | null;
  linker: Linker;
  linkedAt: string;
  // Null when the project isn't open: its files aren't checked any more.
  status: FileStatus | null;
  pastGaps: { from: string; text: string }[];
  // Null when this person isn't allowed to unlink the file.
  unlink: "possible" | "has_history" | null;
};

export type FilesPageData = {
  projectId: string;
  projectName: string;
  projectStatus: ProjectStatus;
  isDemo: boolean;
  drive: DriveView;
  connectHref: string;
  files: LinkedFileView[];
  uploads: UploadView[];
  tags: TagView[];
  // The others, for saying who worked together.
  teammates: { userId: string; name: string }[];
  today: string;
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

  const [links, tracking, withHistory, drive, uploads, tags, project] = await Promise.all([
    listLinkedFiles(supabase, projectId),
    listFileTracking(supabase, projectId),
    filesWithHistory(projectId),
    loadDriveView(user.id),
    listUploads(supabase, projectId),
    listTogetherTags(supabase, projectId),
    findTaskProject(supabase, projectId),
  ]);
  const members = project?.members ?? [];

  const isOpen = access.status === "active";
  const files = links.map((file): LinkedFileView => {
    const kind = fileKind(file.mimeType);
    const { lastCheckedAt = null, gaps = [] } = tracking.get(file.id) ?? {};
    const linker = linkerOf(file, user.id, access.memberIds);
    const mayUnlink = isOpen && canUnlink({ viewerId: user.id, linkedBy: file.linkedBy, isCreator: access.isCreator });
    return {
      id: file.id,
      title: file.title ?? "Untitled file",
      kind,
      kindLabel: fileKindLabel(kind),
      openUrl: linkedFileUrl(kind, file.externalId),
      linker,
      linkedAt: file.linkedAt,
      status: isOpen
        ? fileStatus({
            isDemo: isDemoFileId(file.externalId),
            linkedAt: file.linkedAt,
            linkedBy: file.linkedBy,
            linker,
            lastCheckedAt,
            openGap: gaps.find((gap) => gap.to === null) ?? null,
          })
        : null,
      // A gap that never ended is part of the status, unless there is none.
      pastGaps: gaps
        .filter((gap) => gap.to !== null || !isOpen)
        .map((gap) => ({ from: gap.from, text: gapText(gap) })),
      unlink: mayUnlink ? (withHistory.has(file.id) ? "has_history" : "possible") : null,
    };
  });

  // Files that need someone come first; the rest stay newest first.
  const needsSomeone = (file: LinkedFileView) => file.status?.tone === "problem";
  return {
    projectId,
    projectName: access.projectName,
    projectStatus: access.status,
    isDemo: access.isDemo,
    drive,
    connectHref: connectDriveHref(projectId),
    files: [...files.filter(needsSomeone), ...files.filter((file) => !needsSomeone(file))],
    uploads: uploadViews(uploads, members, user.id, uploadsPath(projectId)),
    tags: tagViews(tags, files, members, user.id),
    teammates: shortNames(members, user.id).filter(({ userId }) => userId !== user.id),
    today: schoolDay(new Date()),
  };
}

export type OwnFileView = { id: string; title: string; projectName: string; href: string };

// The files that depend on this person's Google connection: not those of a project
// that is turned in, because nobody reads them any more. Null when they
// couldn't be loaded, so the Connectors page can leave them out.
export async function loadOwnFiles(userId: string): Promise<OwnFileView[] | null> {
  try {
    const files = await listFilesLinkedBy(await createSupabaseServerClient(), userId);
    return files
      .filter((file) => file.projectStatus === "active")
      .map(({ id, title, projectId, projectName }) => ({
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
