import Link from "next/link";
import type { ProjectHome } from "@/middle/projects/types";
import { Avatar } from "@/frontend/shared/Avatar";
import { DueBadge } from "@/frontend/shared/DueBadge";
import { sectionHeading, textLink } from "@/frontend/shared/styles";
import { LinkRow } from "./LinkRow";

const SHOWN = 5;

// The whole group's unfinished tasks, soonest first. Each line opens that task
// on the board.
export function NextTasks({
  base,
  tasks,
  people,
  colorOf,
}: {
  // The address of the project.
  base: string;
  tasks: ProjectHome["openTasks"];
  people: ProjectHome["people"];
  colorOf: (userId: string | null) => string;
}) {
  const href = `${base}/tasks`;

  return (
    <section aria-labelledby="next-heading">
      <h2 id="next-heading" className={sectionHeading}>
        What&rsquo;s next
      </h2>
      {tasks.length === 0 ? (
        <p className="mt-3 text-muted">
          Every task is done.{" "}
          <Link href={`${base}/submit`} transitionTypes={["forward"]} className={`${textLink} text-foreground`}>
            Turn it in
          </Link>
          , or{" "}
          <Link href={`${href}/new`} transitionTypes={["forward"]} className={`${textLink} text-foreground`}>
            add a task
          </Link>{" "}
          if something is missing.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {tasks.slice(0, SHOWN).map((task) => (
            <LinkRow
              key={task.id}
              href={`${href}#task-${task.id}`}
              title={task.title}
              detail={
                <Owner
                  person={people.find((person) => person.userId !== null && person.userId === task.ownerId)}
                  color={colorOf(task.ownerId)}
                  started={task.status === "doing"}
                />
              }
              end={task.dueDate && <DueBadge dueDate={task.dueDate} />}
            />
          ))}
        </ul>
      )}
      {tasks.length > SHOWN && (
        <Link href={href} transitionTypes={["forward"]} className={`${textLink} mt-2 inline-flex min-h-11 items-center`}>
          See all {tasks.length} unfinished tasks
        </Link>
      )}
    </section>
  );
}

function Owner({
  person,
  color,
  started,
}: {
  person: ProjectHome["people"][number] | undefined;
  color: string;
  started: boolean;
}) {
  if (!person) return <span className="text-muted">Nobody has taken this yet</span>;
  return (
    <span className="mt-1 flex items-center gap-2">
      <Avatar name={person.name} color={color} size="sm" />
      <span className="min-w-0 truncate">{person.isViewer ? "You" : person.name}</span>
      {started && <span className="shrink-0 text-muted">in progress</span>}
    </span>
  );
}
