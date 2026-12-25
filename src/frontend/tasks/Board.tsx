import Link from "next/link";
import type { ReactNode } from "react";
import { closedProjectMessage } from "@/middle/projects/closed";
import { sumPoints } from "@/middle/tasks/agreement";
import { rubricHref } from "@/middle/rubric/address";
import { isFree } from "@/middle/tasks/autoSplit";
import { boardColumns, filterQuery, filterTasks } from "@/middle/tasks/board";
import type { BoardColumn, BoardFilter, BoardTask, TaskBoard, TaskStatus } from "@/middle/tasks/types";
import { workloadByPerson } from "@/middle/tasks/workload";
import { PlusIcon } from "@/frontend/shared/icons";
import { Roll } from "@/frontend/shared/motion/Roll";
import { personClass } from "@/frontend/shared/people";
import { primaryButton, secondaryButton, textLink } from "@/frontend/shared/styles";
import { AutoSplitButton, AutoSplitPlan } from "./AutoSplit";
import { AgreeToAll, EmptyList, FilterLinks } from "./BoardFilters";
import { STATUS_LABELS } from "./labels";
import { TaskCard } from "./TaskCard";
import { WorkSplit } from "./WorkSplit";

// With more tasks than this, a phone gets links to the three lists.
const LONG_BOARD = 10;

export function Board({ board, filter }: { board: TaskBoard; filter: BoardFilter }) {
  const { project, viewer, tasks } = board;
  const listed = filterTasks(tasks, filter, viewer.id);
  const waiting = listed.filter((task) => task.needsMyOk);
  const loads = workloadByPerson(tasks, project.members);
  const done = sumPoints(tasks.filter((task) => task.status === "done"));
  const total = sumPoints(tasks);
  const columns = boardColumns(listed);
  const free = project.members.length > 1 ? tasks.filter(isFree).length : 0;

  const card = (task: BoardTask) => (
    <TaskCard
      key={task.id}
      task={task}
      comments={board.comments.get(task.id) ?? 0}
      ownerColor={personClass(project.members.findIndex((member) => member.userId === task.ownerId))}
      board={{
        projectId: project.id,
        viewerId: viewer.id,
        isOpen: project.status === "active",
        canEdit: viewer.canEdit,
        groupSize: project.members.length,
        colors: project.members.map((_, index) => personClass(index)),
        viewerColor: personClass(project.members.findIndex((member) => member.userId === viewer.id)),
        filter,
      }}
    />
  );

  return (
    <>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
        <div>
          <h2 className="display text-3xl sm:text-4xl">
            {tasks.length === 0 ? (
              "No tasks yet"
            ) : (
              <>
                <Roll value={done} /> of <Roll value={total} /> {total === 1 ? "point" : "points"} done
              </>
            )}
          </h2>
          <p className="mt-2 max-w-xl text-muted">{statusLine(board)}</p>
          {viewer.canEdit && (
            <div className={`mt-5 flex gap-3 ${tasks.length === 0 ? "flex-col sm:flex-row" : "*:flex-1 sm:*:flex-none"}`}>
              <Link
                href={`/projects/${project.id}/tasks/new${filterQuery(filter)}`}
                transitionTypes={["forward"]}
                className={primaryButton}
              >
                <PlusIcon />
                Add task
              </Link>
              {tasks.length === 0 && (
                <Link href={rubricHref(project.id)} transitionTypes={["forward"]} className={secondaryButton}>
                  Start from a rubric
                </Link>
              )}
              {free > 0 && <AutoSplitButton projectId={project.id} />}
            </div>
          )}
          {viewer.canEdit && free > 0 && (
            <AutoSplitPlan projectId={project.id} free={free} members={project.members} viewerId={viewer.id} />
          )}
          {viewer.canEdit && tasks.length > 0 && (
            <Link
              href={rubricHref(project.id)}
              transitionTypes={["forward"]}
              className={`${textLink} mt-3 flex min-h-11 w-fit items-center`}
            >
              Add tasks from a rubric
            </Link>
          )}
        </div>
        {loads.length > 1 && <WorkSplit loads={loads} members={project.members} viewerId={viewer.id} />}
      </div>

      {tasks.length > 0 && (
        <>
          <div className="mt-8 grid grid-cols-1 gap-4">
            {/* One person alone has nothing to filter, unless a link brought them here with a filter on. */}
            {(project.members.length > 1 || filter !== "everyone") && <FilterLinks board={board} current={filter} />}
            {waiting.length > 1 && <AgreeToAll tasks={waiting} projectId={project.id} />}
          </div>

          {listed.length > LONG_BOARD && (
            <nav aria-label="Lists" className="mt-3 flex gap-5 px-2 text-sm lg:hidden">
              {columns.map(({ status, tasks: shown, folded }) => (
                <a key={status} href={`#column-${status}`} className={`${textLink} flex min-h-11 items-center`}>
                  {STATUS_LABELS[status]} {shown.length + folded.length}
                </a>
              ))}
            </nav>
          )}

          {listed.length === 0 ? (
            <EmptyList board={board} filter={filter} />
          ) : (
            // The margins keep a card clear of the sticky headings and message when someone tabs to it.
            <div className="mt-4 grid grid-cols-1 gap-4 **:scroll-mt-16 **:scroll-mb-24 lg:grid-cols-3 lg:items-start">
              {columns.map((column) => (
                <Column key={column.status} column={column} filter={filter} card={card} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

const EMPTY_COLUMN: Record<TaskStatus, string> = {
  todo: "Everything has been started.",
  doing: "Nobody is working on a task right now.",
  done: "Finished tasks land here.",
};

const CARDS = "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1";

function Column({
  column: { status, tasks, folded },
  filter,
  card,
}: {
  column: BoardColumn;
  filter: BoardFilter;
  card: (task: BoardTask) => ReactNode;
}) {
  return (
    <section aria-labelledby={`column-${status}`} className="rounded-2xl bg-surface px-2 pb-2 sm:px-3 sm:pb-3">
      <h3
        id={`column-${status}`}
        tabIndex={-1}
        className="sticky top-0 z-[5] flex items-baseline justify-between rounded-2xl bg-surface px-2 py-3 text-lg font-bold"
      >
        {STATUS_LABELS[status]}
        <span className="text-sm font-semibold text-muted">
          {/* With another filter it counts something else, so then it doesn't roll. */}
          <Roll key={filter} value={tasks.length + folded.length} />
        </span>
      </h3>
      {tasks.length === 0 ? (
        <p className="px-2 pb-2 text-sm text-muted">{filter === "everyone" ? EMPTY_COLUMN[status] : "None here right now."}</p>
      ) : (
        <ul className={CARDS}>{tasks.map(card)}</ul>
      )}
      {folded.length > 0 && (
        // The browser opens this by itself when a link points at a task inside, which React would warn about.
        <details suppressHydrationWarning className="group/older mt-1">
          <summary className="flex min-h-11 list-none items-center px-2 text-sm font-semibold underline underline-offset-4 [&::-webkit-details-marker]:hidden">
            <span className="group-open/older:hidden">Show {folded.length} older</span>
            <span className="hidden group-open/older:inline">Hide older</span>
            <span className="sr-only"> finished {folded.length === 1 ? "task" : "tasks"}</span>
          </summary>
          <ul className={CARDS}>{folded.map(card)}</ul>
        </details>
      )}
    </section>
  );
}

function statusLine({ project, tasks }: TaskBoard): string {
  if (project.status !== "active") return closedProjectMessage(project.status, "tasks");
  if (tasks.length === 0) {
    return "Add one task per piece of work, including research, images and organizing, not just writing. Everyone agrees on the sizes before work starts.";
  }
  if (project.members.length === 1) return "It’s only you so far. Once your group joins, they can take tasks and agree to the split.";
  if (tasks.every((task) => task.agreement.everyone)) return "Everyone has agreed to the whole split.";

  const mine = tasks.filter((task) => task.needsMyOk).length;
  if (mine === 0) return "You’ve agreed to everything. Some tasks still need the rest of the group.";
  return `${mine === 1 ? "One task needs your OK. " : ""}The split counts once the whole group agrees to it.`;
}
