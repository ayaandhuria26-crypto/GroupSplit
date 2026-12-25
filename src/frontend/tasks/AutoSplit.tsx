"use client";

import { useContext, useLayoutEffect, useRef } from "react";
import { SIZE_POINTS } from "@/middle/tasks/agreement";
import { shortNames } from "@/middle/tasks/names";
import { givenText } from "@/middle/tasks/split";
import type { JoinedMember } from "@/middle/tasks/types";
import { pointsText } from "@/middle/tasks/workload";
import { Avatar } from "@/frontend/shared/Avatar";
import { personClass } from "@/frontend/shared/people";
import { primaryButton, secondaryButton } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";
import { BoardContext, TaskActionForm } from "./BoardActions";

// Auto-split has two steps. This button only asks who would get what, and the
// plan below shows it. Nothing changes until somebody says yes there.
export function AutoSplitButton({ projectId }: { projectId: string }) {
  const { plan } = useContext(BoardContext);
  return (
    // Hidden, not gone: "Cancel" puts the keyboard focus back on it.
    <TaskActionForm run="plan-split" projectId={projectId} className={plan ? "hidden" : ""}>
      <SubmitButton pendingText="One moment…" className={`${secondaryButton} w-full`}>
        Auto-split
      </SubmitButton>
    </TaskActionForm>
  );
}

export function AutoSplitPlan({
  projectId,
  free,
  members,
  viewerId,
}: {
  projectId: string;
  // How many tasks nobody has taken.
  free: number;
  members: JoinedMember[];
  viewerId: string;
}) {
  const { plan, close } = useContext(BoardContext);
  const heading = useRef<HTMLHeadingElement>(null);

  // A screen reader goes on reading here.
  useLayoutEffect(() => {
    if (plan) heading.current?.focus({ preventScroll: true });
  }, [plan]);

  if (!plan) {
    return (
      <p className="mt-3 max-w-xl text-sm text-muted max-sm:hidden">
        Auto-split shares out {free === 1 ? "the task nobody has taken" : `the ${free} tasks nobody has taken`}. You see who would
        get what before anything changes.
      </p>
    );
  }

  const names = new Map(shortNames(members, viewerId).map(({ userId, name }) => [userId, name]));
  const given = plan.flatMap(({ userId, tasks }) => tasks.map(({ id }) => givenText({ taskId: id, userId })));

  return (
    <section aria-labelledby="plan-heading" className="rolls-out mt-5 max-w-xl rounded-xl bg-highlight p-4 sm:p-5">
      <h3 ref={heading} id="plan-heading" tabIndex={-1} className="text-lg font-bold outline-none">
        Who would get what
      </h3>
      <p className="mt-1 text-sm">
        The biggest tasks go first, each to whoever has the fewest points at that moment. Nothing has changed yet.
      </p>

      <ul className="mt-4 grid grid-cols-1 gap-4">
        {plan.map(({ userId, before, after, tasks }) => (
          <li key={userId} className="flex items-start gap-3">
            <Avatar
              name={members.find((member) => member.userId === userId)?.name ?? ""}
              color={personClass(members.findIndex((member) => member.userId === userId))}
            />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap justify-between gap-x-3">
                <span className="font-semibold break-words">{userId === viewerId ? "You" : names.get(userId)}</span>
                <Points before={before} after={after} />
              </p>
              <ul className="text-sm">
                {tasks.length === 0 && <li>Nothing new</li>}
                {tasks.map(({ id, title, size }) => (
                  <li key={id} className="flex justify-between gap-3">
                    <span className="min-w-0 break-words">{title}</span>
                    <span className="shrink-0">+{SIZE_POINTS[size]}</span>
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <TaskActionForm run="auto-split" projectId={projectId}>
          {given.map((value) => (
            <input key={value} type="hidden" name="given" value={value} />
          ))}
          <SubmitButton pendingText="Sharing out…" className={`${primaryButton} w-full`}>
            {given.length === 1 ? "Give it out" : "Share them out"}
          </SubmitButton>
        </TaskActionForm>
        <button type="button" onClick={close} className={secondaryButton}>
          Cancel
        </button>
      </div>
    </section>
  );
}

function Points({ before, after }: { before: number; after: number }) {
  if (before === after) return <span className="text-sm">stays at {pointsText(after)}</span>;
  return (
    <span className="text-sm">
      <span className="sr-only">from </span>
      {before}
      <span aria-hidden="true"> → </span>
      <span className="sr-only"> to </span>
      <span className="font-semibold">{pointsText(after)}</span>
    </span>
  );
}
