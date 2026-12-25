import type { Task } from "@/backend/tasks/queries";
import { isUuid } from "@/middle/projects/validation";
import { sumPoints } from "./agreement";

// What Auto-split would do: one entry for each person, in the order they
// joined. The page shows it before anything changes.
export type SplitPlan = {
  userId: string;
  before: number;
  after: number;
  tasks: Pick<Task, "id" | "title" | "size">[];
}[];

// owners is the answer of scoring/split.py: the id of each free task, and who
// should get it.
export function splitPlan(
  tasks: readonly Pick<Task, "id" | "title" | "size" | "ownerId">[],
  members: readonly { userId: string }[],
  owners: Record<string, string>,
): SplitPlan {
  return members.map(({ userId }) => {
    const before = sumPoints(tasks.filter((task) => task.ownerId === userId));
    const given = tasks.filter((task) => owners[task.id] === userId).map(({ id, title, size }) => ({ id, title, size }));
    return { userId, before, after: before + sumPoints(given), tasks: given };
  });
}

// The page sends back what it showed, as "<task id>:<user id>" for each task. So
// what happens is what the person saw, and "Undo" knows what to take back.
export type GivenTask = { taskId: string; userId: string };

export const givenText = ({ taskId, userId }: GivenTask) => `${taskId}:${userId}`;

export function parseGiven(values: readonly unknown[]): GivenTask[] {
  return values.flatMap((value) => {
    const [taskId, userId] = typeof value === "string" ? value.split(":") : [];
    return taskId && userId && isUuid(taskId) && isUuid(userId) ? [{ taskId, userId }] : [];
  });
}
