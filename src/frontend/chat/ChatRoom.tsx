"use client";

import { useEffect, useState } from "react";
import type { ChatPageData } from "@/middle/chat/service";
import { EVERYONE, mentionNames, messageParts } from "@/middle/chat/text";
import type { MessageView } from "@/middle/chat/view";
import { KeepChatFresh } from "./KeepChatFresh";
import { MessageBox } from "./MessageBox";
import { MessageList, type ListedMessage } from "./MessageList";
import { forget, tryAgain, useWaiting, writeMessage, type WaitingMessage } from "./outbox";

// One conversation: its messages, and the box to write in. What someone sends
// shows at once, before the server has it.
export function ChatRoom({ chat }: { chat: ChatPageData }) {
  const { projectId, viewerId, members, isOpen } = chat;
  const conversation = { viewerId, projectId, taskId: chat.task?.id ?? null };
  const waiting = useWaiting(conversation);
  const [toMarkSeen, setToMarkSeen] = useState<string | null>(null);

  const isShown = ({ id }: WaitingMessage) => chat.messages.some((message) => message.id === id);
  const arrived = waiting.filter(isShown);
  useEffect(() => {
    if (arrived.length > 0) forget(conversation, arrived.map(({ id }) => id));
  });

  const onTheWay = waiting.filter((message) => !isShown(message));
  const isSending = onTheWay.some(({ problem }) => problem === null);
  const messages: ListedMessage[] = [
    // "Seen by" belongs under the newest message only.
    ...chat.messages.map((message) => (isSending ? { ...message, seen: null } : message)),
    ...onTheWay.map((message) => ({ ...asView(message, chat), problem: message.problem })),
  ];

  const names = mentionNames(members)
    .filter(({ userId }) => userId !== viewerId)
    .map(({ name }) => name);

  return (
    <>
      <MessageList
        chat={chat}
        messages={messages}
        onRead={setToMarkSeen}
        onTryAgain={(id) => tryAgain(conversation, onTheWay.find((message) => message.id === id)!)}
        onForget={(id) => forget(conversation, [id])}
      />
      {isOpen ? (
        <MessageBox
          conversation={conversation}
          names={names.length > 1 ? [...names, EVERYONE] : names}
          onSend={(body) => writeMessage(conversation, body)}
        />
      ) : (
        <p className="mt-4 text-muted">This project is turned in, so nobody can write here anymore.</p>
      )}
      {isOpen && <KeepChatFresh projectId={projectId} newestAt={messages.at(-1)?.sentAt} toMarkSeen={toMarkSeen} />}
    </>
  );
}

function asView({ id, body, writtenAt, problem }: WaitingMessage, { members, viewerId }: ChatPageData): MessageView {
  const index = members.findIndex(({ userId }) => userId === viewerId);
  return {
    id,
    name: members[index].name,
    index,
    isViewer: true,
    isNew: false,
    sentAt: writtenAt,
    parts: messageParts(body, members),
    seen: problem === null ? "Sending…" : null,
  };
}
