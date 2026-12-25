import type { TogetherTag } from "@/backend/together/queries";
import type { JoinedMember } from "@/backend/tasks/queries";
import type { AttentionItem } from "@/middle/projects/overview/attention";
import { listOf, shortNames } from "@/middle/tasks/names";
import { quoted } from "@/middle/tasks/results";

export type TagView = {
  id: string;
  // "You and Leo, “Report”"
  text: string;
  day: string;
  // What this person can do about it. Null when it's between two others.
  mine: "answer" | "waiting" | "confirmed" | null;
};

export function tagViews(
  tags: readonly TogetherTag[],
  files: readonly { id: string; title: string }[],
  members: readonly JoinedMember[],
  viewerId: string,
): TagView[] {
  const people = shortNames(members, viewerId);
  const nameOf = (userId: string) => people.find((person) => person.userId === userId)?.name ?? "a former member";

  return tags.map(({ id, fileId, day, taggedBy, taggedUserId, isConfirmed }) => {
    const isViewers = taggedBy === viewerId || taggedUserId === viewerId;
    const pair = taggedUserId === viewerId ? [taggedUserId, taggedBy] : [taggedBy, taggedUserId];
    const title = files.find((file) => file.id === fileId)?.title ?? "A file";
    const names = `${nameOf(pair[0])} and ${nameOf(pair[1])}`;
    return {
      id,
      text: `${names.charAt(0).toUpperCase()}${names.slice(1)}, ${quoted(title)}`,
      day,
      mine: !isViewers ? null : isConfirmed ? "confirmed" : taggedUserId === viewerId ? "answer" : "waiting",
    };
  });
}

// For the overview: teammates who are waiting for this person to say yes or no.
export function tagsToAnswer(
  projectId: string,
  tags: readonly TogetherTag[],
  members: readonly JoinedMember[],
  viewerId: string,
): AttentionItem[] {
  const waiting = tags.filter((tag) => tag.taggedUserId === viewerId && !tag.isConfirmed);
  const names = shortNames(members, viewerId).filter(({ userId }) => waiting.some((tag) => tag.taggedBy === userId));
  if (names.length === 0) return [];
  return [
    {
      title: `${listOf(names.map(({ name }) => name))} ${names.length === 1 ? "says" : "say"} you worked together`,
      detail: "Once you confirm it, you share the credit for that day.",
      href: `/projects/${projectId}/files#together`,
    },
  ];
}
