import Link from "next/link";
import { schoolDay } from "@/middle/projects/schoolDay";
import type { ProjectHome } from "@/middle/projects/types";
import { daysUntil, dueCountdown, type DueTone } from "@/frontend/shared/dueCountdown";
import { DueBadge } from "@/frontend/shared/DueBadge";
import { CheckIcon } from "@/frontend/shared/icons";
import { smallPrimaryButton, textLink } from "@/frontend/shared/styles";
import { STATUS_LABEL, TaskProgress } from "../ProjectBits";
import { LinkRow } from "./LinkRow";

// How far the work is, next to how much time is left.
export function ProjectState({ project }: { project: ProjectHome }) {
  const { done, doing, todo, total } = project.counts;
  const unfinished = [doing > 0 && `${doing} in progress`, todo > 0 && `${todo} to do`].filter(Boolean).join(", ");

  // A reminder right below already asks about the task that is due first.
  const mine = project.openTasks.find((task) => task.ownerId === project.viewerId);
  const next = project.status === "active" && project.reminders.length === 0 ? mine : undefined;

  return (
    <section
      aria-labelledby="state-heading"
      className="grid grid-cols-1 gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-end"
    >
      <div>
        {project.className && <p className="mb-2 break-words text-muted">{project.className}</p>}
        <h2 id="state-heading" className="display text-4xl sm:text-5xl">
          {total === 0 ? "No tasks yet" : `${done} of ${total} tasks done`}
        </h2>
        {total > 0 && <TaskProgress done={done} total={total} className="mt-5 h-5" />}
        {unfinished && <p className="mt-3 text-muted">{unfinished}</p>}
        {next && (
          <ul className="mt-2">
            <LinkRow
              href={`/projects/${project.id}/tasks#task-${next.id}`}
              title={next.title}
              detail="Your next task"
              end={next.dueDate && <DueBadge dueDate={next.dueDate} />}
            />
          </ul>
        )}
      </div>
      <TimeLeft project={project} />
    </section>
  );
}

const TONES: Record<DueTone, string> = {
  overdue: "bg-[#c0261c] text-white",
  today: "bg-[#ffb52e] text-ink",
  soon: "bg-[#ffb52e] text-ink",
  later: "bg-surface",
};

const NO_DATE = { text: "No due date", tone: "later" } as const;

const dateFormat = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

function TimeLeft({ project: { id, status, dueDate, counts } }: { project: ProjectHome }) {
  const active = status === "active";
  const today = schoolDay(new Date());
  const { text, tone } = dueDate ? dueCountdown(dueDate, today) : NO_DATE;
  const daysLeft = dueDate ? daysUntil(dueDate, today) : null;

  // The next step from the day before, and as soon as every task is done.
  const allDone = counts.total > 0 && counts.done === counts.total;
  const turnIn = active && (allDone || (daysLeft !== null && daysLeft <= 1));

  return (
    <div
      className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-xl p-5 lg:block ${
        active ? TONES[tone] : TONES.later
      }`}
    >
      <p className="display text-2xl lg:text-4xl">
        {active ? (
          daysLeft !== null && daysLeft > 1 ? `${daysLeft} days left` : text
        ) : (
          <>
            <CheckIcon className="mr-2 inline-block h-7 w-7 align-[-0.15em]" />
            {STATUS_LABEL[status]}
          </>
        )}
      </p>
      {dueDate && (
        <p className="lg:mt-2">
          {dueDate < today ? "Was due" : "Due"} {dateFormat.format(new Date(dueDate))}
        </p>
      )}
      {(turnIn || status === "submitted") && (
        <div className="mt-2 w-full lg:mt-4">
          <Link
            href={`/projects/${id}/submit`}
            transitionTypes={["forward"]}
            className={turnIn ? smallPrimaryButton : `${textLink} inline-flex min-h-11 items-center`}
          >
            {turnIn ? "Turn it in" : "See what you turned in"}
          </Link>
        </div>
      )}
    </div>
  );
}
