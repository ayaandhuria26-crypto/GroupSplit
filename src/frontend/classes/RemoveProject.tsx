"use client";

import { useActionState } from "react";
import { removeProjectAction } from "@/middle/classes/actions";
import { AskFirst } from "@/frontend/projects/settings/AskFirst";
import { FormStatus } from "@/frontend/shared/FormStatus";
import { dangerButton } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";

export function RemoveProject({ classId, projectId }: { classId: string; projectId: string }) {
  const [answer, remove] = useActionState(removeProjectAction, null);

  return (
    <div className="max-w-2xl">
      <AskFirst label="Take this group out of the class">
        <p>
          For a group that typed in the wrong code. They keep their project, and you won&rsquo;t see it anymore. They can
          join again with the class code.
        </p>
        <form action={remove} className="mt-4">
          <input type="hidden" name="classId" value={classId} />
          <input type="hidden" name="projectId" value={projectId} />
          <SubmitButton pendingText="One moment…" className={dangerButton}>
            Take them out
          </SubmitButton>
        </form>
        <FormStatus answer={answer} />
      </AskFirst>
    </div>
  );
}
