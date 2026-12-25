"use client";

import { useActionState } from "react";
import { deductionAction } from "@/middle/classes/actions";
import type { DeductionView } from "@/middle/classes/deductions";
import { Avatar } from "@/frontend/shared/Avatar";
import { formatDay } from "@/frontend/shared/formatDate";
import { FormStatus } from "@/frontend/shared/FormStatus";
import { personClass } from "@/frontend/shared/people";
import { sectionHeading, smallButton, smallPrimaryButton } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";

// The site only suggests. Nothing happens until the teacher presses a button,
// and even then the grade itself is somewhere else.
export function Deductions({
  classId,
  projectId,
  deductions,
}: {
  classId: string;
  projectId: string;
  deductions: DeductionView[];
}) {
  const [answer, decide] = useActionState(deductionAction, null);
  if (deductions.length === 0) return null;

  return (
    <section aria-labelledby="deductions-heading" className="max-w-2xl">
      <h2 id="deductions-heading" className={sectionHeading}>
        Suggested deductions
      </h2>
      <p className="mt-2 text-muted">
        For everyone below the fair range. Read the comments and the numbers first. If you use one, that student sees it on
        their report and nobody else does. You still give the grade yourself.
      </p>
      <ul className="mt-3 divide-y divide-border">
        {deductions.map(({ userId, name, index, percent, appliedAt }) => (
          <li key={userId} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={name} color={personClass(index)} />
              <div className="min-w-0">
                <p className="font-semibold break-words">
                  {name}: {percent}% off
                </p>
                <p className="text-sm text-muted">
                  {appliedAt ? `Used since ${formatDay(new Date(appliedAt))}` : "Only a suggestion"}
                </p>
              </div>
            </div>
            <form action={decide} className="print:hidden">
              <input type="hidden" name="classId" value={classId} />
              <input type="hidden" name="projectId" value={projectId} />
              <input type="hidden" name="studentId" value={userId} />
              <SubmitButton
                name="answer"
                value={appliedAt ? "undo" : "apply"}
                pendingText="Saving…"
                className={appliedAt ? smallButton : smallPrimaryButton}
                label={`${appliedAt ? "Undo" : "Use it"}: ${name}, ${percent}% off`}
              >
                {appliedAt ? "Undo" : "Use it"}
              </SubmitButton>
            </form>
          </li>
        ))}
      </ul>
      <FormStatus answer={answer} />
    </section>
  );
}
