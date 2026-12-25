import type { ProjectTask } from "@/backend/projects/queries";
import { quoted } from "@/middle/tasks/results";
import { addDays } from "../addDays";
import type { AttentionItem } from "./attention";

const QUIET_DAYS = 3;

// Tasks that are at least 3 days late, and whose owner hasn't written anything
// for as long. The group can then give the task to someone else.
export function quietTasks(
  projectId: string,
  openTasks: readonly ProjectTask[],
  members: readonly { userId: string }[],
  // The last day each person wrote a message or checked in.
  lastWords: ReadonlyMap<string, string>,
  viewerId: string,
  today: string,
): AttentionItem[] {
  const limit = addDays(today, -QUIET_DAYS);
  return openTasks
    .filter(
      ({ ownerId, dueDate }) =>
        ownerId !== null &&
        ownerId !== viewerId &&
        members.some(({ userId }) => userId === ownerId) &&
        dueDate !== null &&
        dueDate <= limit &&
        (lastWords.get(ownerId) ?? "") <= limit,
    )
    .map((task) => ({
      title: `No word about ${quoted(task.title)} for ${QUIET_DAYS} days or more`,
      detail: "It’s late. If your group agrees, you can give it to someone else.",
      href: `/projects/${projectId}/tasks/${task.id}/edit`,
    }));
}
