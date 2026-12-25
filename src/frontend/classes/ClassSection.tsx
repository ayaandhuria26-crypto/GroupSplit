"use client";

import { useActionState } from "react";
import { joinClassAction, leaveClassAction } from "@/middle/classes/actions";
import { AskFirst } from "@/frontend/projects/settings/AskFirst";
import { FormStatus } from "@/frontend/shared/FormStatus";
import { dangerButton, fieldLabel, primaryButton, textInput } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";

// The class of a project, on its settings page. Only the person who started
// the project can change it, so the others just see it.
export function ClassSection({
  projectId,
  schoolClass,
  canEdit,
}: {
  projectId: string;
  schoolClass: { name: string; teacherName: string } | null;
  canEdit: boolean;
}) {
  const [joined, join] = useActionState(joinClassAction, null);
  const [left, leave] = useActionState(leaveClassAction, null);

  if (schoolClass) {
    return (
      <>
        <p className="text-lg font-semibold break-words">{schoolClass.name}</p>
        <p className="break-words">Teacher: {schoolClass.teacherName}</p>
        <p className="mt-3 text-muted">
          Your teacher can open the report, how many tasks are done, the photos and files you added, and your days off. They
          can&rsquo;t read your chat or your check-ins.
        </p>
        <FormStatus answer={joined} />
        {canEdit && (
          <div className="mt-4">
            <AskFirst label="Take it out of the class">
              <p>Your teacher won&rsquo;t see this project anymore, and the usual weights count again.</p>
              <form action={leave} className="mt-4">
                <input type="hidden" name="projectId" value={projectId} />
                <SubmitButton pendingText="One moment…" className={dangerButton}>
                  Take it out
                </SubmitButton>
              </form>
              <FormStatus answer={left} />
            </AskFirst>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <p className="text-muted">
        Only if your teacher gave you a class code. They can then open your group&rsquo;s report, with everyone&rsquo;s
        numbers, while you&rsquo;re still working. They can&rsquo;t read your chat or your check-ins.
      </p>
      <form action={join} noValidate className="mt-4">
        <input type="hidden" name="projectId" value={projectId} />
        <label htmlFor="class-code" className={fieldLabel}>
          Class code
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            id="class-code"
            name="code"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={20}
            defaultValue={joined?.typed}
            aria-invalid={joined?.ok === false ? true : undefined}
            className={`${textInput} sm:max-w-56`}
          />
          <SubmitButton pendingText="Looking for it…" className={primaryButton}>
            Join the class
          </SubmitButton>
        </div>
      </form>
      <FormStatus answer={joined ?? left} />
    </>
  );
}
