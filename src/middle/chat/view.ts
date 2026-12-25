import type { Message } from "@/backend/chat/queries";
import type { JoinedMember } from "@/backend/tasks/queries";
import { listOf, shortNames } from "@/middle/tasks/names";
import { messageParts, type MessagePart } from "./text";

export type MessageView = {
  id: string;
  name: string;
  // Their place in the group, which gives them their color. -1 for someone who left.
  index: number;
  isViewer: boolean;
  // Somebody else wrote it, and the viewer hasn't seen it until now.
  isNew: boolean;
  sentAt: string;
  parts: MessagePart[];
  // "Seen by Leo and Sam", under the viewer's newest message only.
  seen: string | null;
};

// The messages of one conversation as this person sees them, oldest first.
export function messageViews(messages: readonly Message[], members: readonly JoinedMember[], viewerId: string): MessageView[] {
  const newestOwn = messages.findLast((message) => message.senderId === viewerId);

  return messages.map((message) => {
    const index = members.findIndex((member) => member.userId === message.senderId);
    const isViewer = message.senderId === viewerId;
    return {
      id: message.id,
      name: members[index]?.name ?? "Former member",
      index,
      isViewer,
      isNew: !isViewer && !message.seenBy.includes(viewerId),
      sentAt: message.sentAt,
      parts: messageParts(message.body, members),
      seen: message === newestOwn ? seenText(message, members, viewerId) : null,
    };
  });
}

function seenText(message: Message, members: readonly JoinedMember[], viewerId: string): string | null {
  const others = shortNames(members, viewerId).filter((member) => member.userId !== viewerId);
  if (others.length === 0) return null;

  const seen = others.filter((member) => message.seenBy.includes(member.userId));
  if (seen.length === 0) return "Not seen yet";
  if (seen.length === others.length && others.length > 1) return "Seen by everyone";
  return `Seen by ${listOf(seen.map(({ name }) => name))}`;
}

export type Conversation = { taskId: string | null; title: string; unread: number };

// The group's chat first, then every task somebody wrote about.
export function conversations(
  tasks: readonly { id: string; title: string }[],
  comments: ReadonlyMap<string, number>,
  unread: readonly Pick<Message, "taskId">[],
  openTaskId: string | null,
): Conversation[] {
  const unreadIn = (taskId: string | null) => unread.filter((message) => message.taskId === taskId).length;
  return [
    { taskId: null, title: "Whole group", unread: unreadIn(null) },
    ...tasks
      .filter((task) => comments.has(task.id) || task.id === openTaskId)
      .map((task) => ({ taskId: task.id, title: task.title, unread: unreadIn(task.id) })),
  ];
}
