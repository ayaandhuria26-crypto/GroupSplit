"use client";

import Link from "next/link";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { chatHref } from "@/middle/chat/address";
import type { ChatPageData } from "@/middle/chat/service";
import type { MessageView } from "@/middle/chat/view";
import { ChevronDownIcon } from "@/frontend/shared/icons";
import { smallPrimaryButton, textLink } from "@/frontend/shared/styles";
import { byDay, dayIn, dayLabel, isSameTurn } from "./days";
import { DeleteMessage, Message, NotSent } from "./Message";
import { useTimeZone } from "./useTimeZone";

// A message that isn't in the chat yet has a problem: null while it is on its
// way, and otherwise the reason why it wasn't sent.
export type ListedMessage = MessageView & { problem?: string | null };

export function MessageList({
  chat,
  messages,
  onRead,
  onTryAgain,
  onForget,
}: {
  chat: ChatPageData;
  messages: ListedMessage[];
  onRead: (newestSeenId: string | null) => void;
  onTryAgain: (id: string) => void;
  onForget: (id: string) => void;
}) {
  const { projectId, task, isOpen, showMore } = chat;
  const list = useRef<HTMLDivElement>(null);
  const place = useReadingPlace(list, chat.messages, messages.at(-1), onRead);
  const [wasDeleted, setWasDeleted] = useState(false);

  // Where they had stopped reading. The line stays there until they leave.
  const [firstNew] = useState(() => chat.messages.find((message) => message.isNew)?.id);

  const timeZone = useTimeZone();
  const today = dayIn(timeZone, new Date());
  const timeFormat = new Intl.DateTimeFormat("en-US", { timeZone, timeStyle: "short" });

  function afterDeleting() {
    setWasDeleted(true);
    // The button that had the keyboard focus is gone.
    list.current?.focus({ preventScroll: true });
  }

  return (
    <div className="relative mt-1 flex min-h-48 flex-1 flex-col sm:mt-3">
      {/* The reversed direction makes the browser start at the newest message and
          stay there. overflow-anchor is off because Safari doesn't have it, and
          useReadingPlace does the same thing everywhere. */}
      <div
        ref={list}
        role="log"
        aria-label={`Messages, ${task?.title ?? "whole group"}`}
        tabIndex={0}
        onScroll={place.onScroll}
        className="relative flex h-0 grow flex-col-reverse overflow-y-auto overscroll-contain rounded-xl bg-surface px-4 pb-4 [overflow-anchor:none] sm:px-5 sm:pb-5"
      >
        {messages.length === 0 ? (
          <p className="m-auto max-w-xs py-4 text-center text-muted">{emptyText(isOpen, task !== null)}</p>
        ) : (
          <div>
            {showMore && (
              <Link
                href={`${chatHref(projectId, task?.id)}${task ? "&" : "?"}show=${showMore}`}
                scroll={false}
                replace
                className={`${textLink} flex min-h-11 items-center justify-center pt-3`}
              >
                Show older messages
              </Link>
            )}
            {byDay(messages, timeZone).map(({ day, messages: ofDay }) => (
              <section key={day} aria-label={dayLabel(day, today)}>
                {/* It stays at the top while its messages go by. */}
                <h3 className="sticky top-0 z-10 bg-surface pt-4 pb-2 text-sm font-semibold text-muted">
                  {dayLabel(day, today)}
                </h3>
                <ol>
                  {ofDay.map((message, index) => (
                    <Fragment key={message.id}>
                      {message.id === firstNew && <NewLine />}
                      <Message
                        message={message}
                        time={timeFormat.format(new Date(message.sentAt))}
                        isSameTurn={message.id !== firstNew && isSameTurn(message, ofDay[index - 1])}
                      >
                        {message.problem && (
                          <NotSent
                            problem={message.problem}
                            onTryAgain={() => onTryAgain(message.id)}
                            onDelete={() => onForget(message.id)}
                          />
                        )}
                        {isOpen && message.isViewer && message.problem === undefined && (
                          <DeleteMessage projectId={projectId} messageId={message.id} onDeleted={afterDeleting} />
                        )}
                      </Message>
                    </Fragment>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}
      </div>

      {place.missed > 0 && (
        <button
          type="button"
          onClick={place.goToEnd}
          className={`${smallPrimaryButton} absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap shadow-lg`}
        >
          {place.missed} new {place.missed === 1 ? "message" : "messages"}
          <ChevronDownIcon />
        </button>
      )}
      <p role="status" className="sr-only">
        {wasDeleted && "Your message was deleted."}
      </p>
    </div>
  );
}

function NewLine() {
  return (
    <li className="mt-4 flex items-center gap-2">
      <span className="rounded-full bg-brand px-2 text-sm font-bold text-ink">New</span>
      <span className="h-0.5 flex-1 rounded-full bg-brand" />
    </li>
  );
}

// Someone this close to the end of the list, in pixels, is reading the newest message.
const NEAR_END = 48;

// Knows what someone has had on the screen, and keeps their place when new
// messages come in. The browser counts from the end of this list: 0 is the end,
// and further up is below 0.
function useReadingPlace(
  list: RefObject<HTMLDivElement | null>,
  messages: readonly MessageView[],
  last: ListedMessage | undefined,
  onRead: (newestSeenId: string | null) => void,
) {
  const newestAt = messages.length > 0 ? Date.parse(messages.at(-1)!.sentAt) : 0;
  const [readUntil, setReadUntil] = useState(newestAt);
  const lastId = useRef(last?.id);

  const isAtEnd = () => list.current!.scrollTop > -NEAR_END;

  // This runs before the browser draws the new message.
  useLayoutEffect(() => {
    const before = document.getElementById(`message-${lastId.current}`);
    lastId.current = last?.id;

    if (last?.isViewer || isAtEnd()) {
      list.current!.scrollTop = 0;
      setReadUntil(newestAt);
    } else if (before) {
      // Everything below the message that was the last one is new.
      const end = list.current!.firstElementChild!.getBoundingClientRect().bottom;
      list.current!.scrollTop -= end - before.getBoundingClientRect().bottom;
    }
  }, [last?.id]);

  const isRead = (message: MessageView) => Date.parse(message.sentAt) <= readUntil;
  const newestSeen = messages.findLast((message) => message.isNew && isRead(message))?.id ?? null;
  useEffect(() => onRead(newestSeen), [newestSeen]);

  return {
    missed: messages.filter((message) => !message.isViewer && !isRead(message)).length,
    onScroll() {
      if (isAtEnd()) setReadUntil(newestAt);
    },
    goToEnd() {
      const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      list.current!.scrollTo({ top: 0, behavior: isStill ? "auto" : "smooth" });
    },
  };
}

function emptyText(isOpen: boolean, isTask: boolean): string {
  if (!isOpen) return "Nobody wrote anything here.";
  if (isTask) return "No comments yet. Write what you found, what you’re stuck on, or what changed.";
  return "No messages yet. Decide who does what, or share a link everyone needs.";
}
