"use client";

import { useActionState } from "react";
import { confirmDayOffAction } from "@/middle/classes/actions";
import type { DayOffView } from "@/middle/daysOff/view";
import { Avatar } from "@/frontend/shared/Avatar";
import { formatDueDate } from "@/frontend/shared/formatDate";
import { FormStatus } from "@/frontend/shared/FormStatus";
import { personClass } from "@/frontend/shared/people";
import { sectionHeading, smallButton, smallPrimaryButton } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";

export function DaysOff({
  classId,
  projectId,
  daysOff,
  isOpen,
}: {
  classId: string;
  projectId: string;
  daysOff: DayOffView[];
  isOpen: boolean;
}) {
  const [answer, confirm] = useActionState(confirmDayOffAction, null);

  return (
    <section aria-labelledby="days-off-heading" className="max-w-2xl">
      <h2 id="days-off-heading" className={sectionHeading}>
        Days off
      </h2>
      <p className="mt-2 text-muted">
        {isOpen
          ? "Students wrote these down themselves. A day you confirm doesn’t count against them."
          : "The confirmed ones didn’t count against them."}
      </p>
      <ul className="mt-3 divide-y divide-border">
        {daysOff.map(({ id, name, index, day, reason, isConfirmed }) => (
          <li key={id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={name} color={personClass(index)} />
              <div className="min-w-0">
                <p className="font-semibold break-words">
                  {name}, {formatDueDate(day)}
                </p>
                <p className="text-sm break-words text-muted">{reason ?? "No reason given"}</p>
                {isConfirmed && <p className="text-sm font-medium text-good">Confirmed</p>}
              </div>
            </div>
            {isOpen && (
              <form action={confirm}>
                <input type="hidden" name="classId" value={classId} />
                <input type="hidden" name="projectId" value={projectId} />
                <input type="hidden" name="dayOffId" value={id} />
                <SubmitButton
                  name="answer"
                  value={isConfirmed ? "no" : "yes"}
                  pendingText="Saving…"
                  className={isConfirmed ? smallButton : smallPrimaryButton}
                  label={`${isConfirmed ? "Undo" : "Confirm"}: ${name}, ${formatDueDate(day)}`}
                >
                  {isConfirmed ? "Undo" : "Confirm"}
                </SubmitButton>
              </form>
            )}
          </li>
        ))}
      </ul>
      <FormStatus answer={answer} />
    </section>
  );
}
