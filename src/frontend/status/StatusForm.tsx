"use client";

import { useActionState } from "react";
import { clearStatusAction, setStatusAction } from "@/middle/status/actions";
import { NOTE_MAX, type Status } from "@/middle/status/view";
import { FormStatus } from "@/frontend/shared/FormStatus";
import { fieldLabel, smallButton, smallPrimaryButton, textInput } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";
import { statusText } from "./statusText";

// The usual small button is grey, and so is the box around it here.
const whiteButton = `${smallButton} bg-background! hover:bg-border!`;

// Tells the group how it's going, without having to write a message about it.
export function StatusForm({ projectId, status }: { projectId: string; status: Status | null }) {
  const [saved, save] = useActionState(setStatusAction, null);
  const [cleared, clear] = useActionState(clearStatusAction, null);
  const newest = (saved?.at ?? 0) > (cleared?.at ?? 0) ? saved : cleared;

  return (
    <>
      {status ? (
        <form action={clear} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <input type="hidden" name="projectId" value={projectId} />
          <div className="min-w-0">
            <p className="font-semibold break-words">{statusText(status)}</p>
            <p className="text-sm text-muted">Your group sees this next to your name.</p>
          </div>
          <SubmitButton pendingText="Saving…" className={`${whiteButton} shrink-0`}>
            {status.kind === "stuck" ? "I’m not stuck anymore" : "I have time again"}
          </SubmitButton>
        </form>
      ) : (
        <details className="group">
          {/* As large as the box around it, so it's easy to press. */}
          <summary className="-m-4 rounded-xl p-4 font-semibold sm:-mx-5 sm:px-5">I&rsquo;m stuck, or busy this week</summary>
          <form action={save} className="mt-3">
            <input type="hidden" name="projectId" value={projectId} />
            <label htmlFor="status-note" className={fieldLabel}>
              What should your group know? <span className="font-normal text-muted">(optional)</span>
            </label>
            <input id="status-note" name="note" maxLength={NOTE_MAX} defaultValue={saved?.typed} className={`mt-2 ${textInput}`} />
            <div className="mt-3 flex flex-wrap gap-2">
              <SubmitButton name="kind" value="stuck" pendingText="Saving…" className={smallPrimaryButton}>
                I&rsquo;m stuck
              </SubmitButton>
              <SubmitButton name="kind" value="busy" pendingText="Saving…" className={whiteButton}>
                Busy this week
              </SubmitButton>
            </div>
            <p className="mt-3 text-sm text-muted">Only your group sees it. It doesn&rsquo;t change anyone&rsquo;s percent.</p>
          </form>
        </details>
      )}
      <FormStatus answer={newest} />
    </>
  );
}
