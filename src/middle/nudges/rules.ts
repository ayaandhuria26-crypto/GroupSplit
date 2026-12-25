import type { TaskStatus } from "@/backend/tasks/queries";
import { addDays } from "@/middle/projects/addDays";
import { schoolDay } from "@/middle/projects/schoolDay";

// When somebody may be reminded of a task. No I/O, so it can be unit tested directly.

export const PINGS_A_DAY = 2;
// After this many reminders without an answer, the site stops asking.
export const MOST_REMINDERS = 3;

const hourFormat = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" });

// From 9 at night to 8 in the morning nobody gets a reminder.
export function isQuietTime(now: Date): boolean {
  const hour = Number(hourFormat.format(now));
  return hour >= 21 || hour < 8;
}

type Deadline = { status: TaskStatus; dueDate: string | null };

// A teammate may ask about a task that is late, or due within 2 days and not started.
export function canPingAbout({ status, dueDate }: Deadline, today: string): boolean {
  if (status === "done" || dueDate === null) return false;
  return dueDate < today || (status === "todo" && dueDate <= addDays(today, 2));
}

// The site itself reminds people the day before, if they haven't started, and
// from the due date on.
export function needsReminder({ status, dueDate }: Deadline, today: string): boolean {
  if (status === "done" || dueDate === null) return false;
  return dueDate <= today || (status === "todo" && dueDate === addDays(today, 1));
}

export type ReminderTask = Deadline & { id: string; projectId: string; ownerId: string };
export type SentNudge = { taskId: string | null; toId: string; type: string; status: string; at: string };

// Which reminders to send now. At most one a day about each task, whoever sent it.
export function remindersToSend<Task extends ReminderTask>(
  tasks: readonly Task[],
  sent: readonly SentNudge[],
  isDayOff: (projectId: string, userId: string) => boolean,
  now: Date,
): Task[] {
  if (isQuietTime(now)) return [];
  const today = schoolDay(now);

  return tasks.filter((task) => {
    if (!needsReminder(task, today) || isDayOff(task.projectId, task.ownerId)) return false;
    const about = sent.filter((nudge) => nudge.taskId === task.id && nudge.toId === task.ownerId);
    if (about.some((nudge) => schoolDay(new Date(nudge.at)) === today)) return false;
    return about.filter((nudge) => nudge.type === "notification" && nudge.status === "sent").length < MOST_REMINDERS;
  });
}
