import "server-only";
import { addNudges, countPings, hasDayOff } from "@/backend/nudges/queries";
import type { Task, TaskProject } from "@/backend/tasks/queries";
import { schoolDay } from "@/middle/projects/schoolDay";
import { notify } from "@/middle/push/notify";
import { firstNameOf, shortNames } from "@/middle/tasks/names";
import { quoted } from "@/middle/tasks/results";
import { canPingAbout, isQuietTime, PINGS_A_DAY } from "./rules";

// A teammate asks the owner of a task about it. The caller has checked that
// this person is in the group and that the project is open.
export async function pingOwner(
  project: TaskProject,
  task: Task,
  viewerId: string,
  now = new Date(),
): Promise<{ ok: boolean; message: string }> {
  const owner = shortNames(project.members, viewerId).find(({ userId }) => userId === task.ownerId);
  const today = schoolDay(now);
  if (!owner || owner.userId === viewerId || !canPingAbout(task, today)) {
    return { ok: false, message: `${quoted(task.title)} changed, so there’s nobody to ping about it.` };
  }
  if (isQuietTime(now)) {
    return { ok: false, message: "Pings are off from 9 at night to 8 in the morning. You can still leave a comment on the task." };
  }

  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const [pings, dayOff] = await Promise.all([
    countPings(project.id, owner.userId, dayAgo),
    hasDayOff(project.id, owner.userId, today),
  ]);
  // Doesn't say why, because a sick day is nobody's business.
  if (dayOff) return { ok: false, message: `${owner.name} can’t be pinged today. You can still leave a comment on the task.` };
  if (pings >= PINGS_A_DAY) {
    return { ok: false, message: `${owner.name} was already pinged ${PINGS_A_DAY} times in the last day, and that’s the limit.` };
  }

  await addNudges([{ projectId: project.id, fromId: viewerId, toId: owner.userId, taskId: task.id, type: "urgent" }]);
  notify([owner.userId], {
    title: `${firstNameOf(project.members, viewerId)} asked about ${quoted(task.title)}`,
    body: "Say if you’re on it, or if you need help.",
    url: `/projects/${project.id}`,
  });
  return { ok: true, message: `${owner.name} will see that the group needs ${quoted(task.title)}.` };
}
