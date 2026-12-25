"use client";

import { useState, type ReactNode } from "react";
import { deleteMessageAction } from "@/middle/chat/actions";
import type { MessagePart } from "@/middle/chat/text";
import type { MessageView } from "@/middle/chat/view";
import { Avatar } from "@/frontend/shared/Avatar";
import { DotsIcon, WarningIcon } from "@/frontend/shared/icons";
import { personClass } from "@/frontend/shared/people";
import { dangerButton, smallButton } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";

// Right after another message of the same person, it needs no name and picture.
export function Message({
  message,
  time,
  isSameTurn,
  children,
}: {
  message: MessageView;
  time: string;
  isSameTurn: boolean;
  children?: ReactNode;
}) {
  return (
    <li id={`message-${message.id}`} className={`relative flex gap-3 ${isSameTurn ? "mt-1.5" : "mt-4 first:mt-0"}`}>
      {isSameTurn ? (
        <span className="w-9 shrink-0" />
      ) : (
        <Avatar name={message.name} color={personClass(message.index)} />
      )}
      <div className="min-w-0 flex-1">
        <p className={isSameTurn ? "sr-only" : "flex flex-wrap items-baseline gap-x-2 pr-8"}>
          <span className="min-w-0 font-semibold break-words">{message.isViewer ? "You" : message.name}</span>
          <time dateTime={message.sentAt} className="text-sm text-muted">
            {time}
          </time>
        </p>
        <p className={`break-words whitespace-pre-wrap ${isSameTurn ? "pr-8" : ""}`}>
          {message.parts.map((part, index) => (
            <Part key={index} part={part} />
          ))}
        </p>
        {message.seen && <p className="text-sm text-muted">{message.seen}</p>}
        {children}
      </div>
    </li>
  );
}

function Part({ part }: { part: MessagePart }) {
  if (part.type === "mention") return <strong className="font-bold">{part.text}</strong>;
  if (part.type === "link") {
    return (
      <a href={part.href} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4">
        {part.text}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  }
  return part.text;
}

// The dots in the corner of one's own message. They ask before anything is gone.
export function DeleteMessage({
  projectId,
  messageId,
  onDeleted,
}: {
  projectId: string;
  messageId: string;
  onDeleted: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function remove(formData: FormData) {
    const answer = await deleteMessageAction(null, formData).catch(() => null);
    if (answer?.ok) onDeleted();
    else setProblem(answer?.message ?? "It’s still there. Check your internet connection and try again.");
  }

  return (
    <>
      <button
        type="button"
        aria-label="Delete this message"
        aria-expanded={asking}
        onClick={() => setAsking(!asking)}
        className="absolute -top-2.5 -right-3 flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-muted hover:text-foreground"
      >
        <DotsIcon />
      </button>
      {asking && (
        <form action={remove} className="mt-1 text-sm">
          <input type="hidden" name="projectId" value={projectId} />
          <input type="hidden" name="messageId" value={messageId} />
          <p className="text-muted">Delete it for everyone? This can&rsquo;t be undone.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <SubmitButton pendingText="Deleting…" className={dangerButton}>
              Yes, delete it
            </SubmitButton>
            <button type="button" onClick={() => setAsking(false)} className={smallButton}>
              Keep it
            </button>
          </div>
          <p role="alert" className="font-semibold text-bad not-empty:mt-2">
            {problem}
          </p>
        </form>
      )}
    </>
  );
}

export function NotSent({ problem, onTryAgain, onDelete }: { problem: string; onTryAgain: () => void; onDelete: () => void }) {
  return (
    <div className="mt-1 text-sm">
      <p role="alert" className="flex items-start gap-1.5 font-semibold text-bad">
        <WarningIcon className="mt-0.5 h-4 w-4" />
        <span className="min-w-0">Not sent. {problem}</span>
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={onTryAgain} className={`${smallButton} bg-background`}>
          Try again
        </button>
        <button type="button" onClick={onDelete} className={`${smallButton} bg-background`}>
          Delete
        </button>
      </div>
    </div>
  );
}
