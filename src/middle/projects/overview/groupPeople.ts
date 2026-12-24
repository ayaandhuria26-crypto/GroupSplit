import type { ProjectDetail, ProjectTask } from "@/backend/projects/queries";
import { sumPoints } from "@/middle/tasks/agreement";

export type GroupPerson = {
  id: string;
  userId: string | null;
  name: string;
  standing: "joined" | "left" | "invited";
  isViewer: boolean;
  startedProject: boolean;
  // Points of the tasks they have taken on. This is not the contribution score.
  points: number;
  donePoints: number;
};

// Members come first, in the order that gives them their colour.
export function groupPeople(
  { members, tasks, createdBy }: Pick<ProjectDetail, "members" | "tasks" | "createdBy">,
  viewerId: string,
): GroupPerson[] {
  const joined = members.filter((member) => member.userId !== null && member.joinedAt !== null);
  const invited = members.filter((member) => member.joinedAt === null);

  // Finished tasks stay with the person who did them, even after they leave.
  const left = new Set<string>();
  for (const { ownerId } of tasks) {
    if (ownerId !== null && !joined.some((member) => member.userId === ownerId)) left.add(ownerId);
  }

  return [
    ...joined.map((member) => ({
      id: member.id,
      userId: member.userId,
      name: member.name ?? "Unknown member",
      standing: "joined" as const,
      isViewer: member.userId === viewerId,
      startedProject: member.userId === createdBy,
      ...pointsOf(member.userId, tasks),
    })),
    ...[...left].map((userId) => ({
      id: userId,
      userId,
      name: "Former member",
      standing: "left" as const,
      isViewer: false,
      startedProject: false,
      ...pointsOf(userId, tasks),
    })),
    ...invited.map((member) => ({
      id: member.id,
      userId: null,
      name: "Invited teammate",
      standing: "invited" as const,
      isViewer: false,
      startedProject: false,
      points: 0,
      donePoints: 0,
    })),
  ];
}

function pointsOf(userId: string | null, tasks: readonly ProjectTask[]) {
  const theirs = tasks.filter((task) => task.ownerId === userId);
  return {
    points: sumPoints(theirs),
    donePoints: sumPoints(theirs.filter((task) => task.status === "done")),
  };
}
