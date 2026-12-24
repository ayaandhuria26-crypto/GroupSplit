import Link from "next/link";
import type { ReactNode } from "react";
import { schoolDay } from "@/middle/projects/schoolDay";
import type { ProjectHome } from "@/middle/projects/types";
import { daysUntil, dueCountdown, type DueTone } from "@/frontend/shared/dueCountdown";
import { CheckIcon } from "@/frontend/shared/icons";
import { textLink } from "@/frontend/shared/styles";
import { STATUS_LABEL, TaskProgress } from "../ProjectBits";

// How far the work is, next to how much time is left.
export function ProjectState({ project }: { project: ProjectHome }) {
  const { done, doing, todo, total } = project.counts;
  const unfinished = [doing > 0 && `${doing} in progress`, todo > 0 && `${todo} to do`].filter(Boolean).join(", ");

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

const dateFormat = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

function TimeLeft({ project: { id, status, dueDate } }: { project: ProjectHome }) {
  const today = schoolDay(new Date());
  const date = dueDate && `${dueDate < today ? "Was due" : "Due"} ${dateFormat.format(new Date(dueDate))}`;

  if (status !== "active") {
    return (
      <Block className="bg-surface" date={date} submitHref={status === "submitted" ? `/projects/${id}/submit` : undefined}>
        <CheckIcon className="mr-2 inline-block h-7 w-7 align-[-0.15em]" />
        {STATUS_LABEL[status]}
      </Block>
    );
  }
  if (!dueDate) return <Block className="bg-surface">No due date</Block>;

  const { text, tone } = dueCountdown(dueDate, today);
  const daysLeft = daysUntil(dueDate, today);
  return (
    <Block className={TONES[tone]} date={date}>
      {daysLeft > 1 ? `${daysLeft} days left` : text}
    </Block>
  );
}

function Block({
  className,
  date,
  submitHref,
  children,
}: {
  className: string;
  date?: string | null;
  // Set once the project is turned in.
  submitHref?: string;
  children: ReactNode;
}) {
  return (
    <div className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-xl p-5 lg:block ${className}`}>
      <p className="display text-2xl lg:text-4xl">{children}</p>
      {date && <p className="lg:mt-2">{date}</p>}
      {submitHref && (
        <Link href={submitHref} className={`${textLink} flex min-h-11 w-full items-center`}>
          See what you turned in
        </Link>
      )}
    </div>
  );
}
