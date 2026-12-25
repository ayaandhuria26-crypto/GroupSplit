"use client";

import { useActionState } from "react";
import { addDaysOffAction, removeDayOffAction } from "@/middle/daysOff/actions";
import { REASON_MAX } from "@/middle/daysOff/rules";
import type { DayOff } from "@/middle/daysOff/view";
import { formatDueDate } from "@/frontend/shared/formatDate";
import { FormStatus } from "@/frontend/shared/FormStatus";
import { fieldLabel, primaryButton, smallButton, textInput } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";

// Someone's own days off, on the settings page of a project.
export function DaysOffSection({
  projectId,
  daysOff,
  isOpen,
  hasTeacher,
}: {
  projectId: string;
  daysOff: DayOff[];
  isOpen: boolean;
  hasTeacher: boolean;
}) {
  const [added, add] = useActionState(addDaysOffAction, null);
  const [removed, remove] = useActionState(removeDayOffAction, null);

  return (
    <>
      <p className="text-muted">
        Sick, or away? You won&rsquo;t get reminders on those days.{" "}
        {hasTeacher
          ? "Once your teacher confirms a day, it doesn’t count against you in the report either. Only you and your teacher see this list."
          : "They only change the report when a teacher confirms them, so your project has to be in a class for that."}
      </p>

      {daysOff.length > 0 && (
        <ul className="mt-4 divide-y divide-border">
          {daysOff.map(({ id, day, reason, isConfirmed }) => (
            <li key={id} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="font-semibold">{formatDueDate(day)}</p>
                <p className="text-sm break-words text-muted">
                  {[reason, isConfirmed ? "Confirmed by your teacher" : hasTeacher ? "Not confirmed yet" : null].filter(Boolean).join(". ")}
                </p>
              </div>
              {isOpen && !isConfirmed && (
                <form action={remove} className="shrink-0">
                  <input type="hidden" name="projectId" value={projectId} />
                  <input type="hidden" name="dayOffId" value={id} />
                  <SubmitButton pendingText="Removing…" className={smallButton} label={`Remove: ${formatDueDate(day)}`}>
                    Remove
                  </SubmitButton>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      <FormStatus answer={removed} />

      {isOpen && (
        <form action={add} noValidate className="mt-5">
          <input type="hidden" name="projectId" value={projectId} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="off-first" className={fieldLabel}>
                Day
              </label>
              <input id="off-first" type="date" name="first" required className={`mt-2 ${textInput}`} />
            </div>
            <div>
              <label htmlFor="off-last" className={fieldLabel}>
                Until <span className="font-normal text-muted">(if it&rsquo;s more than one)</span>
              </label>
              <input id="off-last" type="date" name="last" className={`mt-2 ${textInput}`} />
            </div>
          </div>
          <label htmlFor="off-reason" className={`${fieldLabel} mt-4`}>
            Reason <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="off-reason" name="reason" maxLength={REASON_MAX} className={`mt-2 ${textInput}`} />
          <FormStatus answer={added} />
          <SubmitButton pendingText="Saving…" className={`${primaryButton} mt-4`}>
            Add
          </SubmitButton>
        </form>
      )}
    </>
  );
}
