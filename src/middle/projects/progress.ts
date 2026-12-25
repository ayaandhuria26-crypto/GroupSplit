import type { ProjectStatus, TaskOverview } from "@/backend/projects/queries";

// Pure counting helpers for the dashboard and project home. No I/O, so they
// can be unit tested directly.

export type TaskCounts = {
  total: number;
  todo: number;
  doing: number;
  done: number;
  // Not finished and owned by the viewer.
  myOpen: number;
  // Not finished and the viewer hasn't agreed to its size yet.
  awaitingMyAgreement: number;
};

export function countTasks(tasks: readonly TaskOverview[], viewerId: string): TaskCounts {
  const counts: TaskCounts = { total: 0, todo: 0, doing: 0, done: 0, myOpen: 0, awaitingMyAgreement: 0 };

  for (const task of tasks) {
    counts.total += 1;
    counts[task.status] += 1;
    if (task.status === "done") continue;

    if (task.ownerId === viewerId) counts.myOpen += 1;
    if (!task.agreedBy.includes(viewerId)) counts.awaitingMyAgreement += 1;
  }

  return counts;
}

// Whole-number percentage, so a nearly finished project never shows 100%.
export function percentDone(counts: Pick<TaskCounts, "total" | "done">): number {
  if (counts.total === 0) return 0;
  return Math.floor((counts.done / counts.total) * 100);
}

export type UpcomingTask = {
  id: string;
  title: string;
  dueDate: string | null;
  projectId: string;
  projectName: string;
};

// The viewer's unfinished tasks across active projects: dated ones first (soonest
// first), then undated ones in their original order.
export function upcomingTasksFor(
  projects: readonly { id: string; name: string; status: ProjectStatus; tasks: readonly TaskOverview[] }[],
  viewerId: string,
): UpcomingTask[] {
  const mine: UpcomingTask[] = [];
  for (const project of projects) {
    if (project.status !== "active") continue;
    for (const task of project.tasks) {
      if (task.ownerId !== viewerId || task.status === "done") continue;
      mine.push({ id: task.id, title: task.title, dueDate: task.dueDate, projectId: project.id, projectName: project.name });
    }
  }

  return mine
    .map((task, index) => ({ task, index }))
    .sort((a, b) => {
      if (a.task.dueDate && b.task.dueDate) return a.task.dueDate.localeCompare(b.task.dueDate) || a.index - b.index;
      if (a.task.dueDate) return -1;
      if (b.task.dueDate) return 1;
      return a.index - b.index;
    })
    .map(({ task }) => task);
}

// "Ayaan Dhuria" -> "Ayaan". Falls back to the whole value for single names.
export function firstName(fullName: string | null): string | null {
  const trimmed = fullName?.trim();
  if (!trimmed) return null;
  const [first] = trimmed.split(/\s+/);
  // "Ms. Rivera" stays whole.
  return first.endsWith(".") ? trimmed : first;
}
