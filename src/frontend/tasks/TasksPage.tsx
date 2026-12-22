import Link from "next/link";
import { sumPoints } from "@/middle/tasks/agreement";
import type { TaskBoard, TaskStatus } from "@/middle/tasks/types";
import { AppShell } from "@/frontend/shared/AppShell";
import { errorBanner, primaryButton, secondaryButton } from "@/frontend/shared/styles";
import { STATUS_LABELS } from "./labels";
import { TaskCard } from "./TaskCard";

const COLUMNS: TaskStatus[] = ["todo", "doing", "done"];

export function TasksPage({ board, error }: { board: TaskBoard; error: string | null }) {
  const { project, tasks, viewerId } = board;
  const projectId = project.id;
  const totalPoints = sumPoints(tasks);
  const donePoints = sumPoints(tasks.filter((task) => task.status === "done"));
  const allAgreed = tasks.length > 0 && tasks.every((task) => task.agreement.everyone);

  return (
    <AppShell>
      <Link href={`/projects/${projectId}`} className="text-sm text-muted hover:text-foreground">
        &larr; {project.name}
      </Link>
      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tasks</h1>
          <p className="mt-1 text-muted">
            {tasks.length === 0
              ? "Split the project into tasks. Everyone agrees on sizes before work starts."
              : `${donePoints} of ${totalPoints} points done · ${allAgreed ? "the whole split is agreed" : "some tasks still need agreement"}`}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled
            className={secondaryButton}
            title="Auto-split will balance tasks by size. It's coming soon."
          >
            Auto-split (coming soon)
          </button>
          <Link href={`/projects/${projectId}/tasks/new`} className={primaryButton}>
            Add task
          </Link>
        </div>
      </div>

      {error && (
        <p role="alert" className={`mt-6 ${errorBanner}`}>
          {error}
        </p>
      )}

      {tasks.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-border p-8 text-center">
          <p className="font-medium">No tasks yet</p>
          <p className="mt-1 text-sm text-muted">
            Add one task per piece of work, including research, images and organizing, not just writing.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid gap-8">
          {COLUMNS.map((status) => {
            const column = tasks.filter((task) => task.status === status);
            return (
              <section key={status} aria-labelledby={`column-${status}`}>
                <h2 id={`column-${status}`} className="flex items-baseline gap-2 text-lg font-semibold">
                  {STATUS_LABELS[status]}
                  <span className="text-sm font-normal text-muted">{column.length}</span>
                </h2>
                {column.length === 0 ? (
                  <p className="mt-2 text-sm text-muted">Nothing here.</p>
                ) : (
                  <ul className="mt-3 grid gap-3">
                    {column.map((task) => (
                      <TaskCard key={task.id} task={task} projectId={projectId} viewerId={viewerId} />
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
