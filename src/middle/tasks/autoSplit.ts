import { COMPLEXITY, type SplitTask } from "@/backend/scoring/types";
import type { Task } from "@/backend/tasks/queries";

// Nobody has taken it, and there is still something to do.
export function isFree(task: Pick<Task, "ownerId" | "status">): boolean {
  return task.ownerId === null && task.status !== "done";
}

// What Auto-split has to know: the free tasks, and what everyone already has. A
// finished task without a name on it belonged to an account that is gone now,
// so there is nothing left to give out.
export function tasksToSplit(tasks: readonly Pick<Task, "id" | "size" | "ownerId" | "status">[]): SplitTask[] {
  return tasks
    .filter((task) => task.ownerId !== null || isFree(task))
    .map((task) => ({ task_id: task.id, complexity: COMPLEXITY[task.size], owner: task.ownerId }));
}
