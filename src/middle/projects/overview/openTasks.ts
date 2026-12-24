import type { ProjectTask } from "@/backend/projects/queries";

// The group's unfinished tasks, soonest due date first. Tasks without a date
// come last, in the order they were added.
export function openTasksByDate(tasks: readonly ProjectTask[]): ProjectTask[] {
  return tasks
    .filter((task) => task.status !== "done")
    .sort((a, b) => {
      if (a.dueDate === b.dueDate) return 0;
      if (a.dueDate === null) return 1;
      if (b.dueDate === null) return -1;
      return a.dueDate < b.dueDate ? -1 : 1;
    });
}
