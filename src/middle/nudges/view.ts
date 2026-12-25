import type { OpenNudge } from "@/backend/nudges/queries";
import { shortNames } from "@/middle/tasks/names";

export type Reminder = {
  projectId: string;
  projectName: string;
  taskId: string;
  title: string;
  dueDate: string | null;
  // The first names of the teammates who asked. Empty for a reminder from the site.
  from: string[];
};

// One reminder for each task, however often somebody asked about it.
export function openReminders(nudges: readonly OpenNudge[], viewerId: string): Reminder[] {
  // The task may be done by now, or somebody else's.
  const stillOpen = nudges.filter(({ task }) => task.ownerId === viewerId && task.status !== "done");

  return [...Map.groupBy(stillOpen, ({ task }) => task.id).values()].map((about) => {
    const [{ projectId, projectName, task }] = about;
    const names = new Set(about.flatMap(({ fromName }) => (fromName ? [fromName] : [])));
    return {
      projectId,
      projectName,
      taskId: task.id,
      title: task.title,
      dueDate: task.dueDate,
      from: shortNames([...names].map((name) => ({ userId: name, name })), "").map(({ name }) => name),
    };
  });
}

export const ANSWERS = {
  on_it: "I’m on it.",
  need_help: "I need help with this one.",
};

export type Answer = keyof typeof ANSWERS;

export function isAnswer(value: string): value is Answer {
  return Object.hasOwn(ANSWERS, value);
}
