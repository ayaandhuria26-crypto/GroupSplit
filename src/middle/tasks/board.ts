import type { JoinedMember, Task, TaskStatus } from "@/backend/tasks/queries";
import { canPingAbout } from "@/middle/nudges/rules";
import { schoolDay } from "@/middle/projects/schoolDay";
import { summarizeAgreement, type AgreementSummary } from "./agreement";
import { shortNames } from "./names";
import { canChangeTask, type BoardViewer } from "./permissions";

// What goes where on the task board. No I/O, so it can be unit tested directly.

export type BoardTask = Task & {
  agreement: AgreementSummary;
  // The viewer hasn't agreed yet, and still can.
  needsMyOk: boolean;
  // The viewer may edit, move and delete it.
  canChange: boolean;
  // It's a teammate's task, and late or nearly due.
  canPing: boolean;
};

export function toBoardTasks(tasks: readonly Task[], members: readonly JoinedMember[], viewer: BoardViewer): BoardTask[] {
  const today = schoolDay(new Date());
  const people = shortNames(members, viewer.id);
  return tasks.map((task) => {
    const agreement = summarizeAgreement(task.agreedBy, people, viewer.id);
    return {
      ...task,
      agreement,
      needsMyOk: viewer.canEdit && !agreement.viewerAgreed,
      canChange: canChangeTask(task, viewer),
      canPing:
        viewer.canEdit &&
        task.ownerId !== viewer.id &&
        members.some(({ userId }) => userId === task.ownerId) &&
        canPingAbout(task, today),
    };
  });
}

export type BoardFilter = "everyone" | "mine" | "agree";

// From the address (?show=mine). Anything unknown shows everyone's tasks.
export function parseFilter(show: unknown): BoardFilter {
  return show === "mine" || show === "agree" ? show : "everyone";
}

export function filterQuery(filter: BoardFilter): string {
  return filter === "everyone" ? "" : `?show=${filter}`;
}

// taskId scrolls to that card.
export function boardHref(projectId: string, filter: BoardFilter = "everyone", taskId?: string): string {
  return `/projects/${projectId}/tasks${filterQuery(filter)}${taskId ? `#task-${taskId}` : ""}`;
}

export function filterTasks(tasks: readonly BoardTask[], filter: BoardFilter, viewerId: string): BoardTask[] {
  if (filter === "mine") return tasks.filter((task) => task.ownerId === viewerId);
  if (filter === "agree") return tasks.filter((task) => task.needsMyOk);
  return [...tasks];
}

export type BoardColumn = {
  status: TaskStatus;
  tasks: BoardTask[];
  // Older finished tasks, shown when someone asks for them.
  folded: BoardTask[];
};

const COLUMN_ORDER: TaskStatus[] = ["todo", "doing", "done"];
const FINISHED_SHOWN = 5;

export function boardColumns(tasks: readonly BoardTask[]): BoardColumn[] {
  return COLUMN_ORDER.map((status) => {
    const column = tasks.filter((task) => task.status === status);
    if (status !== "done") return { status, tasks: column.sort(bySoonestDue), folded: [] };

    column.sort(byNewestFinished);
    // Never fold a task that waits for this person, or they would miss it.
    const isShown = (task: BoardTask, index: number) => index < FINISHED_SHOWN || task.needsMyOk;
    return {
      status,
      tasks: column.filter(isShown),
      folded: column.filter((task, index) => !isShown(task, index)),
    };
  });
}

// No date goes last. Equal dates stay in the order the tasks were added,
// because sort() never swaps equal items.
function bySoonestDue(a: BoardTask, b: BoardTask): number {
  if (a.dueDate === b.dueDate) return 0;
  if (a.dueDate === null) return 1;
  if (b.dueDate === null) return -1;
  return a.dueDate < b.dueDate ? -1 : 1;
}

function byNewestFinished(a: BoardTask, b: BoardTask): number {
  return finishedAt(b) - finishedAt(a);
}

function finishedAt(task: BoardTask): number {
  return task.completedAt ? Date.parse(task.completedAt) : 0;
}
