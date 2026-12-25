import type { Status } from "@/backend/status/queries";
import type { JoinedMember } from "@/backend/tasks/queries";
import { chatHref } from "@/middle/chat/address";
import type { AttentionItem } from "@/middle/projects/overview/attention";
import { shortNames } from "@/middle/tasks/names";

export type { Status };

export const NOTE_MAX = 200;
// "This week" is today and the six days after it.
export const BUSY_DAYS = 6;

// Being busy ends by itself. Someone who left the group isn't stuck any more.
export function currentStatuses(statuses: readonly Status[], members: readonly { userId: string }[], today: string): Status[] {
  return statuses.filter(
    ({ userId, untilDay }) => members.some((member) => member.userId === userId) && (untilDay === null || untilDay >= today),
  );
}

// Teammates who are stuck, for "Needs attention". Being busy only shows next to
// a name, because there is nothing to do about it.
export function stuckItems(
  projectId: string,
  statuses: readonly Status[],
  members: readonly JoinedMember[],
  viewerId: string,
): AttentionItem[] {
  return statuses
    .filter(({ kind, userId }) => kind === "stuck" && userId !== viewerId)
    .map(({ userId, note }) => ({
      title: `${shortNames(members, viewerId).find((member) => member.userId === userId)?.name} is stuck`,
      detail: note ?? "Ask what would help.",
      href: chatHref(projectId),
    }));
}
