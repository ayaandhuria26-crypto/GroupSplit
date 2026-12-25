import Link from "next/link";
import type { ReactNode } from "react";
import { chatHref } from "@/middle/chat/address";
import { secondOpinion } from "@/middle/sizes/guess";
import { isFree } from "@/middle/tasks/autoSplit";
import { filterQuery } from "@/middle/tasks/board";
import { listOf } from "@/middle/tasks/names";
import { canChangeSize } from "@/middle/tasks/permissions";
import type { BoardFilter, BoardTask, TaskStatus } from "@/middle/tasks/types";
import { Avatar } from "@/frontend/shared/Avatar";
import { DueBadge } from "@/frontend/shared/DueBadge";
import { dueCountdown } from "@/frontend/shared/dueCountdown";
import { formatDay, formatDueDate } from "@/frontend/shared/formatDate";
import { CheckIcon, DotsIcon } from "@/frontend/shared/icons";
import { Menu } from "@/frontend/shared/Menu";
import { menuItem, smallButton, smallPrimaryButton } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";
import { TaskActionForm } from "./BoardActions";
import { CardMove } from "./CardMove";
import { DeleteTaskButton } from "./DeleteTaskButton";
import { SIZE_LABELS, SIZE_SOURCE_LABELS, STATUS_LABELS } from "./labels";
import { SizeNote } from "./SizeNote";

const NEXT_STATUS: Record<TaskStatus, { status: TaskStatus; label: string }> = {
  todo: { status: "doing", label: "Start" },
  doing: { status: "done", label: "Mark done" },
  done: { status: "doing", label: "Reopen" },
};

type CardContext = {
  projectId: string;
  viewerId: string;
  isOpen: boolean;
  // The viewer is in the group and the project is still open.
  canEdit: boolean;
  groupSize: number;
  // Everyone's highlighter, in the order they joined, and the viewer's own.
  colors: string[];
  viewerColor: string;
  filter: BoardFilter;
};

export function TaskCard({
  task,
  comments,
  ownerColor,
  board,
}: {
  task: BoardTask;
  comments: number;
  ownerColor: string;
  board: CardContext;
}) {
  const { projectId } = board;
  const isMine = task.ownerId === board.viewerId;
  const isDone = task.status === "done";
  const next = NEXT_STATUS[task.status];
  const { everyone, viewerAgreed } = task.agreement;
  const opinion = task.needsMyOk && canChangeSize(task) ? secondOpinion(task.title, task.size) : null;

  // Your own cards show the next step. For someone else's task it's in the menu.
  const nextStep = (className: string) => (
    <TaskActionForm key="next" run="status" projectId={projectId} taskId={task.id}>
      <input type="hidden" name="status" value={next.status} />
      <SubmitButton pendingText="Saving…" className={className} label={`${next.label}: ${task.title}`}>
        {next.label}
      </SubmitButton>
    </TaskActionForm>
  );

  return (
    <CardMove id={task.id}>
      <li
        id={`task-${task.id}`}
        // cardChanges.ts marks the cards where one of these has changed. The second
        // one is whose ink shows the agreement.
        data-state={`${task.status} ${task.ownerId}`}
        data-agreed={everyone ? board.colors.join(" ") : viewerAgreed ? board.viewerColor : ""}
        className={`rounded-xl bg-background p-4 target:outline-3 target:outline-ring ${ownerColor}`}
      >
        <div className="flex items-start gap-2">
          <h4 tabIndex={-1} className="relative isolate min-w-0 flex-1 rounded-sm text-lg leading-snug font-bold break-words">
            {task.title}
          </h4>
          <TaskMenu task={task} board={board} nextStep={task.canChange && !isMine ? nextStep(menuItem) : null} />
        </div>

        {task.description && <Description text={task.description} title={task.title} />}

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          <When task={task} isOpen={board.isOpen} />
          <span title={sizeSource(task)}>
            {SIZE_LABELS[task.size].name}, {SIZE_LABELS[task.size].points}
            <span className="sr-only">. {sizeSource(task)}.</span>
          </span>
          {board.groupSize > 1 && <Agreement task={task} isOpen={board.isOpen} />}
          {(comments > 0 || (board.canEdit && !isDone)) && (
            <Link
              href={chatHref(projectId, task.id)}
              transitionTypes={["forward"]}
              className="-my-3 py-3 font-semibold underline underline-offset-4"
            >
              {comments === 0 ? "Comment" : `${comments} ${comments === 1 ? "comment" : "comments"}`}
              <span className="sr-only"> on {task.title}</span>
            </Link>
          )}
        </div>

        {opinion && (
          <p className="mt-2 text-sm text-muted">
            <SizeNote guess={opinion} says="would call this" />
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Owner task={task} isMine={isMine} color={ownerColor} />
          <div className="flex flex-wrap gap-2 empty:hidden">
            {task.needsMyOk && (
              <TaskActionForm key="agree" run="agree" projectId={projectId} taskId={task.id}>
                <input type="hidden" name="seenVersion" value={task.agreementVersion} />
                <SubmitButton pendingText="Saving…" className={smallPrimaryButton} label={`I agree: ${task.title}`}>
                  I agree
                </SubmitButton>
              </TaskActionForm>
            )}
            {task.canChange && isFree(task) && (
              <TaskActionForm key="take" run="take" projectId={projectId} taskId={task.id}>
                <SubmitButton pendingText="Saving…" className={smallButton} label={`Take it: ${task.title}`}>
                  Take it
                </SubmitButton>
              </TaskActionForm>
            )}
            {task.canPing && (
              <TaskActionForm key="ping" run="ping" projectId={projectId} taskId={task.id}>
                <SubmitButton pendingText="Pinging…" className={smallButton} label={`Ping ${task.ownerName} about ${task.title}`}>
                  Ping
                </SubmitButton>
              </TaskActionForm>
            )}
            {task.canChange && isMine && nextStep(isDone || task.needsMyOk ? smallButton : smallPrimaryButton)}
          </div>
        </div>

        <p className="sr-only">Status: {STATUS_LABELS[task.status]}.</p>
      </li>
    </CardMove>
  );
}

function TaskMenu({ task, board, nextStep }: { task: BoardTask; board: CardContext; nextStep: ReactNode }) {
  const canWithdraw = board.canEdit && task.agreement.viewerAgreed;
  if (!task.canChange && !canWithdraw) return null;

  return (
    <div className="-my-2 -mr-2">
      <Menu label={`More for ${task.title}`} trigger={<DotsIcon />}>
        {nextStep}
        {task.canChange && (
          <Link
            href={`/projects/${board.projectId}/tasks/${task.id}/edit${filterQuery(board.filter)}`}
            transitionTypes={["forward"]}
            className={menuItem}
          >
            Edit<span className="sr-only"> {task.title}</span>
          </Link>
        )}
        {task.canChange && task.status === "doing" && (
          <TaskActionForm run="status" projectId={board.projectId} taskId={task.id}>
            <input type="hidden" name="status" value="todo" />
            <SubmitButton pendingText="Saving…" className={menuItem} label={`Move back to To do: ${task.title}`}>
              Move back to To do
            </SubmitButton>
          </TaskActionForm>
        )}
        {canWithdraw && (
          <TaskActionForm run="withdraw" projectId={board.projectId} taskId={task.id}>
            <SubmitButton pendingText="Saving…" className={menuItem} label={`Withdraw agreement: ${task.title}`}>
              Withdraw my agreement
            </SubmitButton>
          </TaskActionForm>
        )}
        {task.canChange && <DeleteTaskButton projectId={board.projectId} taskId={task.id} title={task.title} />}
      </Menu>
    </div>
  );
}

// About three lines on a phone. Longer details are cut there, with a button for
// the rest. <details> makes that work before the page's scripts load.
const LONG_DETAILS = 120;

function Description({ text, title }: { text: string; title: string }) {
  const isLong = text.length > LONG_DETAILS || text.split("\n").length > 3;
  return (
    <div className="group/text mt-1 text-sm text-muted">
      <p className={`break-words whitespace-pre-line ${isLong ? "line-clamp-3 group-has-[details[open]]/text:line-clamp-none" : ""}`}>
        {text}
      </p>
      {isLong && (
        <details className="group/more -mt-1.5 -mb-2.5">
          <summary className="inline-flex min-h-11 list-none items-center font-semibold underline underline-offset-4 [&::-webkit-details-marker]:hidden">
            <span className="group-open/more:hidden">Show more</span>
            <span className="hidden group-open/more:inline">Show less</span>
            <span className="sr-only"> about {title}</span>
          </summary>
        </details>
      )}
    </div>
  );
}

function When({ task, isOpen }: { task: BoardTask; isOpen: boolean }) {
  if (task.status === "done") {
    return task.completedAt && <span>Finished {formatDay(new Date(task.completedAt))}</span>;
  }
  if (!task.dueDate) return null;
  // Nobody can finish it any more, so the days don't count on.
  if (!isOpen) return <span>Due {formatDueDate(task.dueDate)}</span>;

  const { text, tone } = dueCountdown(task.dueDate);
  // Colour only when it's close, so the urgent ones stand out.
  return tone === "later" ? <span title={formatDueDate(task.dueDate)}>{text}</span> : <DueBadge dueDate={task.dueDate} />;
}

function Agreement({ task, isOpen }: { task: BoardTask; isOpen: boolean }) {
  const { everyone, missing, agreedCount, total } = task.agreement;
  if (!everyone) {
    const waiting = missing.length > 2 ? `${agreedCount} of ${total} agreed` : `Waiting for ${listOf(missing)} to agree`;
    return (
      <span data-ink="agreed" className="relative isolate">
        {isOpen ? waiting : "Not everyone agreed"}
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1">
      <CheckIcon className="h-4 w-4 text-good" />
      <span data-ink="agreed" className="relative isolate">
        Agreed by everyone
      </span>
    </span>
  );
}

function Owner({ task, isMine, color }: { task: BoardTask; isMine: boolean; color: string }) {
  // Someone who left keeps the work they finished, but their name is hidden.
  const name = task.ownerName ?? "Former member";
  return (
    <p className="flex min-w-0 flex-1 basis-20 items-center gap-2 text-sm">
      <span className="sr-only">Owner: </span>
      {/* An empty circle, until the ink of whoever takes the task fills it. */}
      <span aria-hidden="true" data-ink="circle" className="relative flex h-6 w-6 shrink-0">
        <span
          className={`absolute inset-0 rounded-full border-2 border-dashed border-input ${task.ownerId === null ? "" : "invisible"}`}
        />
        {task.ownerId !== null && <Avatar name={name} color={color} size="sm" />}
      </span>
      {task.ownerId === null ? (
        // Finished work loses its owner when that person deletes their account.
        <span className="text-muted">{task.status === "done" ? "No name on this" : "Nobody yet"}</span>
      ) : (
        // The room on both sides is for the stroke.
        <span data-ink="name" className="relative isolate -mx-1 truncate px-1 font-semibold">
          {isMine ? "You" : name}
        </span>
      )}
    </p>
  );
}

function sizeSource(task: BoardTask): string {
  if (task.sizeSource === "group_agreed" && !task.agreement.everyone) return "Size proposed by the group";
  return SIZE_SOURCE_LABELS[task.sizeSource];
}
