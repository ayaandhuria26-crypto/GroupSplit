import type { ClassProject, TurnedIn } from "@/backend/classes/queries";

export type GroupRow = {
  id: string;
  name: string;
  members: { userId: string; name: string }[];
  done: number;
  total: number;
  dueDate: string | null;
  turnedInAt: string | null;
  // What the teacher may want to look at. Empty when there is nothing.
  notes: string[];
};

// The groups of one class. Those with something to look at come first, then
// the ones that are due soonest.
export function groupRows(projects: readonly ClassProject[], turnedIn: readonly TurnedIn[], today: string): GroupRow[] {
  const rows = projects.map((project): GroupRow => {
    const submission = turnedIn.find(({ projectId }) => projectId === project.id);
    const done = project.tasks.filter((task) => task.isDone).length;
    const notes: string[] = [];
    if (!submission && project.daysOffWaiting > 0) notes.push(`${count(project.daysOffWaiting, "day")} off to confirm`);
    if (submission && submission.flags > 0) notes.push(`${count(submission.flags, "thing")} worth a look`);
    if (!submission && project.dueDate && project.dueDate < today) notes.push("Past the due date");
    return {
      id: project.id,
      name: project.name,
      members: project.members,
      done,
      total: project.tasks.length,
      dueDate: project.dueDate,
      turnedInAt: submission?.submittedAt ?? null,
      notes,
    };
  });

  const order = (row: GroupRow) => `${row.notes.length > 0 ? 0 : 1} ${row.dueDate ?? "9999"} ${row.name}`;
  return rows.sort((a, b) => order(a).localeCompare(order(b)));
}

function count(amount: number, thing: string): string {
  return `${amount} ${thing}${amount === 1 ? "" : "s"}`;
}
