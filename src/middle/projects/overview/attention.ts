import type { ProjectTask } from "@/backend/projects/queries";
import type { TrackingTone } from "@/middle/files/tracking";

export type AttentionItem = { title: string; detail: string; href: string };

type CheckedFile = { title: string; tracking: { tone: TrackingTone; text: string } };

// What needs sorting out now, most urgent first, each with a link to where to
// do it. Empty when everything is fine. Dates are calendar dates ("2027-02-21").
export function attentionItems({
  projectId,
  openTasks,
  files,
  viewerId,
  today,
}: {
  projectId: string;
  openTasks: readonly ProjectTask[];
  files: readonly CheckedFile[];
  viewerId: string;
  today: string;
}): AttentionItem[] {
  const items: AttentionItem[] = [];
  const tasksHref = `/projects/${projectId}/tasks`;

  // Files with the same problem share one line.
  const untracked = files.filter((file) => file.tracking.tone === "problem");
  for (const reason of new Set(untracked.map((file) => file.tracking.text))) {
    const titles = untracked.filter((file) => file.tracking.text === reason).map((file) => file.title);
    items.push({ title: `Check ${quoted(titles)}`, detail: reason, href: `/projects/${projectId}/files` });
  }

  function addTasks(tasks: readonly ProjectTask[], one: string, many: string, href = `${tasksHref}#task-${tasks[0]?.id}`) {
    if (tasks.length === 0) return;
    items.push({
      title: tasks.length === 1 ? `1 task ${one}` : `${tasks.length} tasks ${many}`,
      detail: quoted(tasks.map((task) => task.title)),
      href,
    });
  }

  const pastDue = openTasks.filter((task) => task.dueDate !== null && task.dueDate < today);
  const notTaken = openTasks.filter((task) => task.ownerId === null);
  const notAgreed = openTasks.filter((task) => !task.agreedBy.includes(viewerId));

  addTasks(pastDue, "is past its due date", "are past their due date");
  addTasks(notTaken, "still needs someone", "still need someone");
  addTasks(notAgreed, "is waiting for you to agree", "are waiting for you to agree", `${tasksHref}?show=agree`);

  return items;
}

// “A”, “A” and “B”, or “A”, “B” and 3 more
function quoted(titles: readonly string[]): string {
  const [first, second] = titles.map((title) => `“${title}”`);
  if (titles.length === 1) return first;
  if (titles.length === 2) return `${first} and ${second}`;
  return `${first}, ${second} and ${titles.length - 2} more`;
}
