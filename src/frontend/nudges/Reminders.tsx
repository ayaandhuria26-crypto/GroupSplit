"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { answerReminderAction } from "@/middle/nudges/actions";
import type { Reminder } from "@/middle/nudges/view";
import { boardHref } from "@/middle/tasks/board";
import { listOf } from "@/middle/tasks/names";
import { dueCountdown } from "@/frontend/shared/dueCountdown";
import { sectionHeading, smallButton, smallPrimaryButton } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";

const SHOWN = 3;

// What somebody still has to answer. showProject is for the page with all
// projects, which only has room for the first few.
export function Reminders({ reminders, showProject = false }: { reminders: Reminder[]; showProject?: boolean }) {
  const [answer, send] = useActionState(answerReminderAction, null);
  const status = useRef<HTMLParagraphElement>(null);

  // The button that was pressed is gone, together with its reminder.
  useEffect(() => {
    if (answer && document.activeElement === document.body) status.current?.focus();
  }, [answer]);

  if (reminders.length === 0 && !answer) return null;
  const shown = showProject ? reminders.slice(0, SHOWN) : reminders;

  return (
    <section aria-labelledby="reminders-heading" className="rounded-xl bg-highlight p-5 sm:p-6">
      <h2 id="reminders-heading" className={sectionHeading}>
        {reminders.length > 0 ? "Waiting for your answer" : "Thanks for answering"}
      </h2>
      <p ref={status} role="status" tabIndex={-1} className={`outline-none ${answer && !answer.ok ? "text-bad" : ""}`}>
        {answer && (
          <span key={answer.at} className="mt-2 block font-medium">
            {answer.message}
          </span>
        )}
      </p>
      <ul className="mt-3 divide-y divide-foreground/15">
        {shown.map((reminder) => (
          <li
            key={reminder.taskId}
            className="flex flex-col gap-3 py-4 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
          >
            <div className="min-w-0">
              <Link
                href={boardHref(reminder.projectId, "everyone", reminder.taskId)}
                transitionTypes={[showProject ? "open-project" : "forward"]}
                className="font-semibold break-words hover:underline"
              >
                {reminder.title}
              </Link>
              <p className="text-sm break-words">
                {[whyNow(reminder), showProject && reminder.projectName].filter(Boolean).join(" · ")}
              </p>
            </div>
            <form action={send} className="flex shrink-0 flex-wrap gap-2">
              <input type="hidden" name="projectId" value={reminder.projectId} />
              <input type="hidden" name="taskId" value={reminder.taskId} />
              <AnswerButton answer="on_it" title={reminder.title} />
              <AnswerButton answer="need_help" title={reminder.title} />
            </form>
          </li>
        ))}
      </ul>
      {shown.length < reminders.length && (
        <p className="mt-4 text-sm">{reminders.length - shown.length} more when you open your projects.</p>
      )}
    </section>
  );
}

function AnswerButton({ answer, title }: { answer: "on_it" | "need_help"; title: string }) {
  const text = answer === "on_it" ? "I’m on it" : "I need help";
  return (
    <SubmitButton
      name="answer"
      value={answer}
      pendingText={text}
      label={`${text}: ${title}`}
      className={answer === "on_it" ? smallPrimaryButton : smallButton}
    >
      {text}
    </SubmitButton>
  );
}

function whyNow({ from, dueDate }: Reminder): string {
  const due = dueDate && dueCountdown(dueDate).text;
  if (from.length === 0) return due ?? "No due date";
  return [`${listOf(from)} asked about it`, due].filter(Boolean).join(". ");
}
