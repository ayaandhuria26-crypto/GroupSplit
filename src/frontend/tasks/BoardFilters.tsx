import Link from "next/link";
import { isFree } from "@/middle/tasks/autoSplit";
import { boardHref, filterTasks } from "@/middle/tasks/board";
import type { BoardFilter, BoardTask, TaskBoard } from "@/middle/tasks/types";
import { smallPrimaryButton, textLink } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";
import { TaskActionForm } from "./BoardActions";
import { FilterCount } from "./FilterCount";

const FILTERS: { filter: BoardFilter; label: string }[] = [
  { filter: "everyone", label: "Everyone" },
  { filter: "mine", label: "Mine" },
  { filter: "agree", label: "Needs my OK" },
];

// Plain links, so a filter works without scripts, survives a reload and can be shared.
export function FilterLinks({ board, current }: { board: TaskBoard; current: BoardFilter }) {
  return (
    <nav aria-label="Which tasks to show" className="flex gap-1 border-b border-border sm:gap-2">
      {FILTERS.map(({ filter, label }) => (
        <Link
          key={filter}
          href={boardHref(board.project.id, filter)}
          scroll={false}
          aria-current={filter === current ? "page" : undefined}
          className={`-mb-px flex min-h-11 items-center gap-1.5 border-b-4 px-2 pt-1 font-semibold whitespace-nowrap sm:px-3 ${
            filter === current ? "border-current" : "border-transparent text-muted hover:text-foreground"
          }`}
        >
          {label}
          <FilterCount count={filterTasks(board.tasks, filter, board.viewer.id).length} />
        </Link>
      ))}
    </nav>
  );
}

// Sends every task with the version that is on the screen, so nobody agrees to
// something they haven't seen.
export function AgreeToAll({ tasks, projectId }: { tasks: BoardTask[]; projectId: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-highlight px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <p>
        <span className="font-bold">{tasks.length} tasks need your OK.</span> Check the size and who&rsquo;s doing each one.
      </p>
      <TaskActionForm run="agree-all" projectId={projectId} className="shrink-0">
        {tasks.map((task) => (
          <input key={task.id} type="hidden" name="seen" value={`${task.id}:${task.agreementVersion}`} />
        ))}
        <SubmitButton pendingText="Saving…" className={`${smallPrimaryButton} w-full`}>
          I agree to all {tasks.length}
        </SubmitButton>
      </TaskActionForm>
    </div>
  );
}

// Shown instead of three empty columns.
export function EmptyList({ board, filter }: { board: TaskBoard; filter: BoardFilter }) {
  const isOpen = board.project.status === "active";
  const someAreFree = board.tasks.some(isFree);
  const { title, text } =
    filter === "mine"
      ? {
          title: isOpen ? "You don’t have a task yet" : "No task has your name on it",
          text: !isOpen
            ? "Nobody can take or add a task anymore."
            : someAreFree
              ? "Some tasks have nobody yet. Press “Take it” on one and it shows up here."
              : "Ask your group what you can take on, or add a task for yourself.",
        }
      : {
          title: "Nothing is waiting for you",
          text: isOpen
            ? "You’ve agreed to every task. If someone changes one, it comes back here."
            : "Nobody can agree to a task anymore.",
        };

  return (
    <section className="mt-4 rounded-2xl bg-surface p-6">
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="mt-1 max-w-xl text-muted">{text}</p>
      <Link href={boardHref(board.project.id)} scroll={false} className={`${textLink} mt-2 inline-flex min-h-11 items-center`}>
        Show everyone&rsquo;s tasks
      </Link>
    </section>
  );
}
