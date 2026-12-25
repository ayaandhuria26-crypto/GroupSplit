"use client";

import { useActionState } from "react";
import { cancelMeetingAction } from "@/middle/meetings/actions";
import { AskFirst } from "@/frontend/projects/settings/AskFirst";
import { FormStatus } from "@/frontend/shared/FormStatus";
import { dangerButton } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";

export function CancelMeeting({ projectId, meetingId, label }: { projectId: string; meetingId: string; label: string }) {
  const [answer, cancel] = useActionState(cancelMeetingAction, null);

  return (
    <div>
      <AskFirst label={label}>
        <p>It goes away for the whole group.</p>
        <form action={cancel} className="mt-4">
          <input type="hidden" name="projectId" value={projectId} />
          <input type="hidden" name="meetingId" value={meetingId} />
          <SubmitButton pendingText="One moment…" className={dangerButton}>
            {label}
          </SubmitButton>
        </form>
      </AskFirst>
      <FormStatus answer={answer} />
    </div>
  );
}
