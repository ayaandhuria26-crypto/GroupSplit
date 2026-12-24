"use client";

import { useActionState, useEffect, useRef } from "react";
import { takeBackAction, type TakeBackState } from "@/middle/submission/actions";
import { AskFirst } from "@/frontend/projects/settings/AskFirst";
import { Notice } from "@/frontend/shared/Notice";
import { smallPrimaryButton } from "@/frontend/shared/styles";

const INITIAL_STATE: TakeBackState = {};

export function TakeBackForm({ projectId }: { projectId: string }) {
  const [state, takeBack, isWorking] = useActionState(takeBackAction, INITIAL_STATE);
  const answer = useRef<HTMLDivElement>(null);

  // The button was switched off in the meantime, so it has lost the focus.
  useEffect(() => {
    if (state.error) answer.current?.focus();
  }, [state]);

  return (
    <AskFirst label="Take it back">
      <p>
        Your group can change everything again. The saved PDFs are deleted, and your teacher&rsquo;s link shows nothing until
        you turn in again. Then the new time counts.
      </p>
      <div ref={answer} tabIndex={-1} className="mt-4 outline-none empty:hidden">
        {state.error && !isWorking && <Notice tone="error">{state.error}</Notice>}
      </div>
      <form action={takeBack} className="mt-4">
        <input type="hidden" name="projectId" value={projectId} />
        <button type="submit" disabled={isWorking} className={smallPrimaryButton}>
          {isWorking ? "Taking it back…" : "Yes, take it back"}
        </button>
      </form>
    </AskFirst>
  );
}
