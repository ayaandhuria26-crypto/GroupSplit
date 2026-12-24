import Link from "next/link";
import type { CalendarDay, UpcomingTask } from "@/middle/projects/types";
import { DueBadge } from "@/frontend/shared/DueBadge";
import { sectionHeading } from "@/frontend/shared/styles";

const MOST_SHOWN = 5;

export function ComingUp({ tasks, calendar }: { tasks: UpcomingTask[]; calendar: CalendarDay[] | null }) {
  const more = tasks.length - MOST_SHOWN;
  return (
    <section aria-labelledby="upcoming-heading">
      <h2 id="upcoming-heading" className={sectionHeading}>
        Your next tasks
      </h2>
      {calendar && <TwoWeeks days={calendar} />}
      {tasks.length === 0 ? (
        <p className="mt-5 text-muted">Nothing assigned to you right now.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {tasks.slice(0, MOST_SHOWN).map((task) => (
            <li key={task.id}>
              <Link
                href={`/projects/${task.projectId}/tasks#task-${task.id}`}
                transitionTypes={["open-project"]}
                className="group flex min-h-16 items-center justify-between gap-3 rounded-md py-3"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold group-hover:underline">{task.title}</span>
                  <span className="block truncate text-sm text-muted">{task.projectName}</span>
                </span>
                {task.dueDate && <DueBadge dueDate={task.dueDate} />}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {more > 0 && <p className="border-t border-border pt-3 text-sm text-muted">{more} more in your projects</p>}
    </section>
  );
}

const weekdayFormat = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });

// Hidden from screen readers: the same tasks and due dates are written out in
// the list below and on the project folders.
function TwoWeeks({ days }: { days: CalendarDay[] }) {
  const anyTask = days.some((day) => day.tasks.length > 0);
  const anyProject = days.some((day) => day.projects.length > 0);

  return (
    <div aria-hidden="true" className="mt-5 max-w-sm">
      <div className="grid grid-cols-7 gap-1 text-center text-sm font-semibold">
        {days.slice(0, 7).map((day) => (
          <span key={day.date} className="pb-1 text-xs font-medium text-muted">
            {weekdayFormat.format(new Date(day.date))}
          </span>
        ))}
        {days.map((day, index) => (
          <span
            key={day.date}
            title={whatsDue(day)}
            className={`flex aspect-square items-center justify-center rounded-lg ${lookOf(day)} ${
              index === 0 ? "outline-2 -outline-offset-2 outline-foreground" : ""
            }`}
          >
            {Number(day.date.slice(-2))}
          </span>
        ))}
      </div>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        {anyTask && <Key look="bg-brand">Your task is due</Key>}
        {anyProject && <Key look="bg-foreground">Project is due</Key>}
      </p>
    </div>
  );
}

function lookOf(day: CalendarDay): string {
  if (day.projects.length > 0) return "bg-foreground text-background";
  if (day.tasks.length > 0) return "bg-brand text-ink";
  return "text-muted";
}

function whatsDue({ tasks, projects }: CalendarDay): string | undefined {
  return [...projects.map((name) => `Project due: ${name}`), ...tasks].join("\n") || undefined;
}

function Key({ look, children }: { look: string; children: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className={`h-3.5 w-3.5 rounded ${look}`} />
      {children}
    </span>
  );
}
