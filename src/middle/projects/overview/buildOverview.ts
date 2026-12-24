import type { FileTracking } from "@/backend/files/queries";
import type { TaskChangeEntry } from "@/backend/projects/overview";
import type { ProjectDetail, ProjectStatus, ProjectTask } from "@/backend/projects/queries";
import { fileKind, linkedFileUrl, type FileKind } from "@/middle/files/rules";
import { trackingStatus } from "@/middle/files/tracking";
import { countTasks, type TaskCounts } from "../progress";
import { attentionItems, type AttentionItem } from "./attention";
import { groupPeople, type GroupPerson } from "./groupPeople";
import { openTasksByDate } from "./openTasks";
import { schoolDay } from "../schoolDay";
import { taskChanges, type TaskChange } from "./taskChanges";

export type OverviewFile = { id: string; title: string; kind: FileKind | null; openUrl: string | null };

export type ProjectOverview = {
  id: string;
  name: string;
  className: string | null;
  status: ProjectStatus;
  dueDate: string | null;
  inviteCode: string;
  counts: TaskCounts;
  people: GroupPerson[];
  openTasks: ProjectTask[];
  attention: AttentionItem[];
  files: OverviewFile[];
  // False when we couldn't find out whether the files are being tracked.
  trackingKnown: boolean;
  // Null when the list couldn't be loaded.
  changes: TaskChange[] | null;
};

// Turns the rows from the database into what the overview page shows.
export function buildOverview({
  project,
  tracking,
  changes,
  viewerId,
  now,
}: {
  project: ProjectDetail;
  tracking: ReadonlyMap<string, FileTracking> | null;
  changes: readonly TaskChangeEntry[] | null;
  viewerId: string;
  now: Date;
}): ProjectOverview {
  const people = groupPeople(project, viewerId);
  const openTasks = openTasksByDate(project.tasks);

  const names = new Map<string, string>();
  for (const person of people) {
    if (person.standing === "joined" && person.userId) names.set(person.userId, person.name);
  }

  const files = project.files.map((file) => {
    const kind = fileKind(file.mimeType);
    const checks = tracking?.get(file.id);
    return {
      id: file.id,
      title: file.title ?? "Untitled file",
      kind,
      openUrl: linkedFileUrl(kind, file.externalId),
      tracking: trackingStatus(checks?.lastCheckedAt ?? null, checks?.openGapReason ?? null, now),
    };
  });

  return {
    id: project.id,
    name: project.name,
    className: project.className,
    status: project.status,
    dueDate: project.dueDate,
    inviteCode: project.inviteCode,
    counts: countTasks(project.tasks, viewerId),
    people,
    openTasks,
    // A project that is handed in or archived has nothing left to sort out.
    attention:
      project.status === "active"
        ? attentionItems({
            projectId: project.id,
            openTasks,
            files,
            viewerId,
            today: schoolDay(now),
          })
        : [],
    files,
    trackingKnown: tracking !== null,
    changes: changes && taskChanges(changes, names, viewerId),
  };
}
