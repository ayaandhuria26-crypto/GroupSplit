import type { Task, TaskProject } from "@/backend/tasks/queries";
import { closedProjectMessage } from "@/middle/projects/closed";
import { friendlyTaskError } from "./errors";

// The same rules the database enforces (guard_task_write, guard_task_delete and
// can_change_finished_task), so the page never offers a button that would fail.

export type BoardViewer = {
  id: string;
  // Joined this project, and the project is still open.
  canEdit: boolean;
  isCreator: boolean;
};

export function boardViewer(project: Pick<TaskProject, "status" | "creatorId" | "members">, userId: string): BoardViewer {
  const isMember = project.members.some((member) => member.userId === userId);
  return {
    id: userId,
    canEdit: isMember && project.status === "active",
    isCreator: isMember && project.creatorId === userId,
  };
}

// Editing, moving and deleting. Finished work counts toward the score, so only
// the person who did it or the project's creator may touch it. If nobody is
// listed on a finished task, anyone in the group can fix that.
export function canChangeTask(task: Pick<Task, "status" | "ownerId">, viewer: BoardViewer): boolean {
  if (!viewer.canEdit) return false;
  if (task.status !== "done") return true;
  return task.ownerId === null || task.ownerId === viewer.id || viewer.isCreator;
}

// Why this person can't change the task, or add one when there is no task yet.
// Null means they can.
export function changeProblem(
  project: Pick<TaskProject, "status">,
  task: Pick<Task, "status" | "ownerId"> | null,
  viewer: BoardViewer,
): string | null {
  if (project.status !== "active") return closedProjectMessage(project.status, "tasks");
  if (!viewer.canEdit) return friendlyTaskError("P0002");
  if (task && !canChangeTask(task, viewer)) return friendlyTaskError("GS423");
  return null;
}

// A size from the teacher or the rubric stays as it is.
export function canChangeSize(task: Pick<Task, "sizeSource">): boolean {
  return task.sizeSource !== "teacher" && task.sizeSource !== "rubric";
}
