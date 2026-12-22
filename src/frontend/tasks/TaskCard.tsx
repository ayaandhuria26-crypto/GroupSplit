import Link from "next/link";
import type { BoardTask, TaskStatus } from "@/middle/tasks/types";
import { agreeToTaskAction, setTaskStatusAction, withdrawAgreementAction } from "@/middle/tasks/actions";
import { formatDueDate } from "@/frontend/shared/formatDate";
import { DeleteTaskButton } from "./DeleteTaskButton";
import { SIZE_SOURCE_LABELS, STATUS_LABELS } from "./labels";

const smallButton =
  "inline-flex items-center justify-center rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium " +
  "transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

const smallPrimaryButton =
  "inline-flex items-center justify-center rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-accent-foreground " +
  "transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

const NEXT_STATUS: Record<TaskStatus, { status: TaskStatus; label: string }[]> = {
  todo: [{ status: "doing", label: "Start" }],
  doing: [
    { status: "done", label: "Mark done" },
    { status: "todo", label: "Back to to do" },
  ],
  done: [{ status: "doing", label: "Reopen" }],
};

export function TaskCard({ task, projectId, viewerId }: { task: BoardTask; projectId: string; viewerId: string }) {
  const { agreement } = task;
  const hidden = (
    <>
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="taskId" value={task.id} />
    </>
  );

  return (
    <li id={`task-${task.id}`} className="scroll-mt-6 rounded-xl border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 font-semibold break-words">{task.title}</h3>
        <span
          className="shrink-0 rounded-md bg-accent-soft px-2 py-0.5 font-mono text-sm font-semibold"
          title={`Size ${task.size}`}
        >
          {task.size}
        </span>
      </div>

      {task.description && <p className="mt-1 text-sm whitespace-pre-line text-muted">{task.description}</p>}

      <dl className="mt-3 grid gap-1 text-sm text-muted sm:grid-cols-2">
        <div>
          <dt className="sr-only">Owner</dt>
          <dd>
            {task.ownerName ? (
              <>
                {task.ownerName}
                {task.ownerId === viewerId && " (you)"}
              </>
            ) : (
              "Nobody yet"
            )}
          </dd>
        </div>
        <div>
          <dt className="sr-only">Due</dt>
          <dd>{task.dueDate ? `Due ${formatDueDate(task.dueDate)}` : "No due date"}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="sr-only">Size source</dt>
          <dd>{SIZE_SOURCE_LABELS[task.sizeSource]}</dd>
        </div>
      </dl>

      <div className="mt-3 rounded-lg bg-background px-3 py-2 text-sm">
        {agreement.everyone ? (
          <p className="font-medium text-green-700 dark:text-green-400">Agreed by everyone</p>
        ) : (
          <>
            <p className="font-medium">
              {agreement.agreedCount} of {agreement.total} agreed
            </p>
            {agreement.missing.length > 0 && (
              <p className="text-muted">Waiting for {agreement.missing.join(", ")}</p>
            )}
          </>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {agreement.viewerAgreed ? (
          <form action={withdrawAgreementAction}>
            {hidden}
            <button type="submit" className={smallButton}>
              Withdraw agreement
            </button>
          </form>
        ) : (
          <form action={agreeToTaskAction}>
            {hidden}
            <button type="submit" className={smallPrimaryButton}>
              I agree
            </button>
          </form>
        )}

        {NEXT_STATUS[task.status].map((option) => (
          <form key={option.status} action={setTaskStatusAction}>
            {hidden}
            <input type="hidden" name="status" value={option.status} />
            <button type="submit" className={smallButton} aria-label={`${option.label}: ${task.title}`}>
              {option.label}
            </button>
          </form>
        ))}

        <span className="ml-auto flex items-center gap-4">
          <Link
            href={`/projects/${projectId}/tasks/${task.id}/edit`}
            className="text-sm font-medium hover:underline"
            aria-label={`Edit ${task.title}`}
          >
            Edit
          </Link>
          <DeleteTaskButton projectId={projectId} taskId={task.id} title={task.title} />
        </span>
      </div>

      <p className="sr-only">Status: {STATUS_LABELS[task.status]}</p>
    </li>
  );
}
