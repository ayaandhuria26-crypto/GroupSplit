import type { LinkedFile } from "@/backend/files/queries";
import type { ProjectDetail, ProjectStatus } from "@/backend/projects/queries";
import type { RemovedPerson } from "@/backend/projects/settings";

export type SettingsPerson = {
  userId: string;
  name: string;
  isViewer: boolean;
  startedProject: boolean;
  // What the group loses when this person goes.
  openTasks: number;
  trackedFiles: number;
};

export type ProjectSettings = {
  id: string;
  name: string;
  className: string | null;
  dueDate: string | null;
  status: ProjectStatus;
  inviteCode: string;
  // In the order that gives everyone their colour.
  people: SettingsPerson[];
  // Empty unless the viewer started the project.
  removed: RemovedPerson[];
  // Null when whoever started the project isn't in it any more.
  starterName: string | null;
  viewerStartedIt: boolean;
  // Nobody could open the project after this person left, so they delete it instead.
  viewerIsLast: boolean;
  taskCount: number;
  fileCount: number;
};

// Being the one who started a project only counts while still in it, the same
// rule the database uses (is_project_creator).
export function startedProject(project: Pick<ProjectDetail, "createdBy" | "members">, userId: string): boolean {
  return (
    project.createdBy === userId &&
    project.members.some((member) => member.userId === userId && member.joinedAt !== null)
  );
}

export function buildSettings({
  project,
  files,
  removed,
  viewerId,
  viewerIsLast,
}: {
  project: ProjectDetail;
  files: readonly Pick<LinkedFile, "linkedBy">[];
  removed: RemovedPerson[];
  viewerId: string;
  viewerIsLast: boolean;
}): ProjectSettings {
  const people = project.members.flatMap<SettingsPerson>(({ userId, name, joinedAt }) => {
    if (userId === null || joinedAt === null) return [];
    return {
      userId,
      name: name ?? "Unknown member",
      isViewer: userId === viewerId,
      startedProject: startedProject(project, userId),
      openTasks: project.tasks.filter((task) => task.ownerId === userId && task.status !== "done").length,
      trackedFiles: files.filter((file) => file.linkedBy === userId).length,
    };
  });

  return {
    id: project.id,
    name: project.name,
    className: project.className,
    dueDate: project.dueDate,
    status: project.status,
    inviteCode: project.inviteCode,
    people,
    removed,
    starterName: people.find((person) => person.startedProject)?.name ?? null,
    viewerStartedIt: startedProject(project, viewerId),
    viewerIsLast,
    taskCount: project.tasks.length,
    fileCount: files.length,
  };
}
