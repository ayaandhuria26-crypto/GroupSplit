import type { Message } from "@/backend/chat/queries";
import type { JoinedMember } from "@/backend/tasks/queries";
import { shortNames } from "@/middle/tasks/names";
import { quoted } from "@/middle/tasks/results";
import { chatHref } from "./address";
import { mentionedIn } from "./text";

const SHOWN = 90;

// New messages as lines for "Needs attention": first the one that calls this
// person by name, then one line for each conversation.
export function unreadItems(
  projectId: string,
  // Newest first.
  unread: readonly Message[],
  tasks: readonly { id: string; title: string }[],
  members: readonly JoinedMember[],
  viewerId: string,
): { title: string; detail: string; href: string }[] {
  const nameOf = (userId: string | null) =>
    shortNames(members, viewerId).find((member) => member.userId === userId)?.name ?? "Former member";
  const line = (message: Message) => `${nameOf(message.senderId)}: ${shorten(message.body)}`;

  const mention = unread.find((message) => mentionedIn(message.body, members).includes(viewerId));
  const rest = Map.groupBy(
    unread.filter((message) => message.taskId !== mention?.taskId || !mention),
    (message) => message.taskId,
  );

  return [
    ...(mention
      ? [{ title: `${nameOf(mention.senderId)} mentioned you`, detail: shorten(mention.body), href: chatHref(projectId, mention.taskId) }]
      : []),
    ...[...rest].map(([taskId, messages]) => {
      const title = tasks.find((task) => task.id === taskId)?.title;
      const count = messages.length;
      return {
        title: title
          ? `${count} new ${count === 1 ? "comment" : "comments"} on ${quoted(title)}`
          : `${count} new ${count === 1 ? "message" : "messages"} in the chat`,
        detail: line(messages[0]),
        href: chatHref(projectId, taskId),
      };
    }),
  ];
}

export function shorten(body: string): string {
  const letters = Array.from(body.replace(/\s+/g, " "));
  return letters.length <= SHOWN ? letters.join("") : `${letters.slice(0, SHOWN).join("").trimEnd()}…`;
}
