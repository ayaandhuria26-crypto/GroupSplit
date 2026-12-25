import "server-only";
import { addNudges, listDaysOff, listDueTasks, listNudgesAboutDueTasks, type DueTask } from "@/backend/nudges/queries";
import { addDays } from "@/middle/projects/addDays";
import { schoolDay } from "@/middle/projects/schoolDay";
import { sendNow, type Notification } from "@/middle/push/notify";
import { quoted } from "@/middle/tasks/results";
import { isQuietTime, remindersToSend } from "./rules";

// Runs together with the regular check of the files, every few minutes.
export async function sendReminders(now = new Date()): Promise<number> {
  if (isQuietTime(now)) return 0;

  const today = schoolDay(now);
  const tomorrow = addDays(today, 1);
  const [tasks, sent, daysOff] = await Promise.all([
    listDueTasks(tomorrow),
    listNudgesAboutDueTasks(tomorrow),
    listDaysOff(today),
  ]);
  const due = remindersToSend(tasks, sent, (projectId, userId) => daysOff.has(`${projectId} ${userId}`), now);

  await addNudges(
    due.map((task) => ({
      projectId: task.projectId,
      fromId: null,
      toId: task.ownerId,
      taskId: task.id,
      type: "notification" as const,
    })),
  );
  await Promise.all(
    [...Map.groupBy(due, ({ ownerId }) => ownerId)].map(([ownerId, tasks]) => sendNow([ownerId], dueNotification(tasks, today), now)),
  );
  return due.length;
}

// One for each person, however many of their tasks are due.
export function dueNotification(tasks: readonly DueTask[], today: string): Notification {
  const [{ title, dueDate, projectId }] = tasks;
  const when = dueDate < today ? "is late" : dueDate === today ? "is due today" : "is due tomorrow";
  return {
    title: tasks.length === 1 ? `${quoted(title)} ${when}` : `${tasks.length} of your tasks are due`,
    body: "Say if you’re on it, or if you need help.",
    url: tasks.length === 1 ? `/projects/${projectId}` : "/projects",
  };
}
