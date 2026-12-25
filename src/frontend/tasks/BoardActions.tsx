"use client";

import {
  createContext,
  useActionState,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import { flushSync } from "react-dom";
import type { BoardFilter, SplitPlan, TaskResult } from "@/middle/tasks/types";
import { CheckIcon, CloseIcon, WarningIcon } from "@/frontend/shared/icons";
import { settle } from "@/frontend/shared/motion/paper";
import { SubmitButton } from "@/frontend/shared/SubmitButton";
import { cardStates, flash, showChanges, type CardStates } from "./cardChanges";

export const BoardContext = createContext<{
  send: (formData: FormData) => void;
  // What Auto-split would do, while somebody is looking at it.
  plan: SplitPlan | null;
  // Takes away the plan, or the message.
  close: () => void;
}>({ send: () => {}, plan: null, close: () => {} });

// Where someone was on the board when they pressed a button.
type Place = {
  button: HTMLElement | null;
  // Set when the button is inside a card's menu.
  menu: HTMLDetailsElement | null;
  cardId: string | null;
  neighbour: Element | null;
  column: Element | null;
};

// Wraps the board. Every button inside sends its form through here, so one spot
// says what happened and the person keeps their place on the page.
export function BoardActions({
  action,
  saved,
  projectId,
  filter,
  children,
}: {
  action: (previous: TaskResult | null, formData: FormData) => Promise<TaskResult>;
  // What the task form just saved, if someone came from there.
  saved: TaskResult | null;
  projectId: string;
  filter: BoardFilter;
  children: ReactNode;
}) {
  const [result, send] = useActionState(action, saved);
  const [closed, setClosed] = useState<TaskResult | null>(null);
  const [shownFilter, setShownFilter] = useState(filter);
  const place = useRef<Place | null>(null);
  const seen = useRef<{ filter: BoardFilter; cards: CardStates } | null>(null);
  const message = useRef<HTMLParagraphElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const latest = result !== closed ? result : null;
  const plan = latest?.plan ?? null;
  // The plan has its own place on the page, next to the button that asks for it.
  const shown = plan ? null : latest;

  // With another filter on, the task in the message may not be listed any more.
  if (filter !== shownFilter) {
    setShownFilter(filter);
    setClosed(result);
  }

  // Arriving at one card, from the task form or a link like /tasks#task-123.
  useEffect(() => {
    if (window.location.hash.startsWith("#task-")) showCard(window.location.hash.slice(1));
    // Start at the message, so a screen reader reads what was saved.
    if (saved) message.current?.focus({ preventScroll: true });
    // Only when the page opens. Later results are handled below.
  }, []);

  // Marks what is different from the last time, whoever changed it. This runs
  // before the new board shows, so a card is already marked while it slides.
  useLayoutEffect(() => {
    if (seen.current?.filter === filter) showChanges(seen.current.cards);
    seen.current = { filter, cards: cardStates() };
  }, [filter, children]);

  useLayoutEffect(() => {
    if (!result || !place.current) return;
    settle(bar.current);
    // After a problem the menu stays open, to try again.
    if (result.ok && place.current.menu) place.current.menu.open = false;

    // The pressed button is often gone now. Without this, the keyboard focus
    // would jump back to the top of the page.
    if (document.activeElement === document.body) focusNear(place.current, message.current);
  }, [result]);

  function rememberPlace(event: SyntheticEvent<HTMLElement, SubmitEvent>) {
    const button = event.nativeEvent.submitter;
    const card = button?.closest("[data-state]") ?? null;
    // The first <details> in a card is its menu. Delete opens inside it.
    const menu = card?.querySelector("details") ?? null;
    place.current = {
      button,
      menu: menu?.contains(button) ? menu : null,
      cardId: card?.id ?? null,
      neighbour: card?.nextElementSibling ?? card?.previousElementSibling ?? null,
      column: card?.closest("section") ?? null,
    };
  }

  function close() {
    // First without the plan or the message, so that its place on the page is there again.
    flushSync(() => setClosed(result));
    focusNear(place.current, message.current);
  }

  return (
    <BoardContext value={{ send, plan, close }}>
      <div onSubmit={rememberPlace}>{children}</div>

      <div onSubmit={rememberPlace} className="board-message pointer-events-none sticky bottom-4 z-10 mt-6">
        <div
          ref={bar}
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
          {shown?.undo && shown.undo.length > 0 && (
            <TaskActionForm run="undo-split" projectId={projectId} className="shrink-0">
              {shown.undo.map((given) => (
                <input key={given} type="hidden" name="given" value={given} />
              ))}
              <SubmitButton
                pendingText="Undoing…"
                className="flex min-h-11 cursor-pointer items-center px-2 font-semibold underline underline-offset-4"
              >
                Undo
              </SubmitButton>
            </TaskActionForm>
          )}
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
    </BoardContext>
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
  run:
    | "agree"
    | "agree-all"
    | "withdraw"
    | "take"
    | "status"
    | "ping"
    | "delete"
    | "plan-split"
    | "auto-split"
    | "undo-split";
  projectId: string;
  taskId?: string;
  className?: string;
  children: ReactNode;
}) {
  const { send } = useContext(BoardContext);
  return (
    <form action={send} className={className}>
      <input type="hidden" name="do" value={run} />
      <input type="hidden" name="projectId" value={projectId} />
      {taskId && <input type="hidden" name="taskId" value={taskId} />}
      {children}
    </form>
  );
}

// The first of these that is still on the page: the same button, the same card
// (which may be in another column now), the card next to it, the column, the
// message.
function focusNear(place: Place | null, message: HTMLElement | null) {
  const card = place?.cardId ? document.getElementById(place.cardId) : null;
  const choices = [
    place?.button,
    card?.querySelector<HTMLElement>("h4"),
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
