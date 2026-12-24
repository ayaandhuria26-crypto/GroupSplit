"use client";

import { createContext, useActionState, useContext, useEffect, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import type { BoardFilter, TaskResult } from "@/middle/tasks/types";
import { CheckIcon, CloseIcon, WarningIcon } from "@/frontend/shared/icons";

const SendContext = createContext<(formData: FormData) => void>(() => {});

// Where someone was on the board when they pressed a button.
type Place = {
  button: HTMLElement | null;
  // Set when the button is inside a card's menu.
  menu: HTMLDetailsElement | null;
  card: Element | null;
  neighbour: Element | null;
  column: Element | null;
};

// Wraps the board. Every button inside sends its form through here, so one spot
// says what happened and the person keeps their place on the page.
export function BoardActions({
  action,
  saved,
  filter,
  children,
}: {
  action: (previous: TaskResult | null, formData: FormData) => Promise<TaskResult>;
  // What the task form just saved, if someone came from there.
  saved: TaskResult | null;
  filter: BoardFilter;
  children: ReactNode;
}) {
  const [result, send] = useActionState(action, saved);
  const [closed, setClosed] = useState<TaskResult | null>(null);
  const [shownFilter, setShownFilter] = useState(filter);
  const place = useRef<Place | null>(null);
  const message = useRef<HTMLParagraphElement>(null);
  const shown = result !== closed ? result : null;

  // With another filter on, the task in the message may not be listed any more.
  if (filter !== shownFilter) {
    setShownFilter(filter);
    setClosed(result);
  }

  // Arriving at one card, from the task form or a link like /tasks#task-123.
  useEffect(() => {
    if (!window.location.hash.startsWith("#task-")) return;
    showCard(window.location.hash.slice(1));
    // Start at the message, so a screen reader reads what was saved.
    if (saved) message.current?.focus({ preventScroll: true });
    // Only when the page opens. Later results are handled below.
  }, []);

  useEffect(() => {
    if (!result || !place.current) return;
    if (result.movedTaskId) flash(document.getElementById(`task-${result.movedTaskId}`));
    // After a problem the menu stays open, to try again.
    if (result.ok && place.current.menu) place.current.menu.open = false;

    // The pressed button is often gone now. Without this, the keyboard focus
    // would jump back to the top of the page.
    if (document.activeElement === document.body) focusNear(place.current, message.current);
  }, [result]);

  function rememberPlace(event: SyntheticEvent<HTMLElement, SubmitEvent>) {
    const button = event.nativeEvent.submitter;
    const card = button?.closest("li") ?? null;
    // The first <details> in a card is its menu. Delete opens inside it.
    const menu = card?.querySelector("details") ?? null;
    place.current = {
      button,
      menu: menu?.contains(button) ? menu : null,
      card,
      neighbour: card?.nextElementSibling ?? card?.previousElementSibling ?? null,
      column: card?.closest("section") ?? null,
    };
  }

  function close() {
    setClosed(result);
    focusNear(place.current, message.current);
  }

  return (
    <SendContext value={send}>
      <div onSubmit={rememberPlace}>{children}</div>

      <div className="pointer-events-none sticky bottom-4 z-10 mt-6">
        <div
          className={
            shown
              ? "pointer-events-auto flex w-fit max-w-full items-center gap-2 rounded-lg bg-foreground py-1.5 pr-1.5 pl-4 text-background shadow-lg"
              : ""
          }
        >
          {shown && (shown.ok ? <CheckIcon /> : <WarningIcon />)}
          {/* Always on the page, because screen readers only read out changes to something that was already there. */}
          <p ref={message} role="status" tabIndex={-1} className="min-w-0 text-sm font-medium break-words sm:text-base">
            {shown && <span key={shown.at}>{shown.message}</span>}
          </p>
          {shown?.movedTaskId && (
            <a
              href={`#task-${shown.movedTaskId}`}
              onClick={(event) => {
                event.preventDefault();
                showCard(`task-${shown.movedTaskId}`);
              }}
              className="flex min-h-11 shrink-0 items-center px-2 font-semibold underline underline-offset-4"
            >
              Show it
            </a>
          )}
          {shown && (
            <button
              type="button"
              onClick={close}
              aria-label="Close this message"
              className="flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-current/15"
            >
              <CloseIcon />
            </button>
          )}
        </div>
      </div>
    </SendContext>
  );
}

// One button's form. `run` is what the server should do with the task.
export function TaskActionForm({
  run,
  projectId,
  taskId,
  className,
  children,
}: {
  run: "agree" | "agree-all" | "auto-split" | "withdraw" | "take" | "status" | "delete";
  projectId: string;
  taskId?: string;
  className?: string;
  children: ReactNode;
}) {
  const send = useContext(SendContext);
  return (
    <form action={send} className={className}>
      <input type="hidden" name="do" value={run} />
      <input type="hidden" name="projectId" value={projectId} />
      {taskId && <input type="hidden" name="taskId" value={taskId} />}
      {children}
    </form>
  );
}

// The first of these that is still on the page: the same button, the same card,
// the card next to it, the column, the message.
function focusNear(place: Place | null, message: HTMLElement | null) {
  const choices = [
    place?.button,
    place?.card?.querySelector<HTMLElement>("h4"),
    place?.neighbour?.querySelector<HTMLElement>("h4"),
    place?.column?.querySelector<HTMLElement>("h3"),
    message,
  ];
  choices.find((element) => element?.isConnected)?.focus({ preventScroll: true });
}

function showCard(id: string) {
  const card = document.getElementById(id);
  if (!card) return;
  // It may be among the older finished tasks, which start folded.
  const fold = card.closest("details");
  if (fold) fold.open = true;
  card.scrollIntoView({ block: "center" });
  card.querySelector("h4")?.focus({ preventScroll: true });
  flash(card);
}

// A few seconds of yellow, like a highlighter, so the eye finds the card.
function flash(card: Element | null) {
  card?.animate([{ backgroundColor: "var(--highlight)" }, { backgroundColor: "var(--background)" }], {
    duration: 2500,
    easing: "ease-in",
  });
}
