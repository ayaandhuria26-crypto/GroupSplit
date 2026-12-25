"use client";

import { useActionState, useEffect, useRef } from "react";
import { checkInAction } from "@/middle/checkins/actions";
import { CHECK_IN_MAX } from "@/middle/checkins/messages";
import { Notice } from "@/frontend/shared/Notice";
import { fieldLabel, primaryButton, sectionHeading, textInput } from "@/frontend/shared/styles";

// Two short questions, a few times per project. The form goes away once it is answered.
export function CheckInForm({ projectId, isOpen }: { projectId: string; isOpen: boolean }) {
  const [answer, send, sending] = useActionState(checkInAction, null);
  const status = useRef<HTMLDivElement>(null);
  const did = useRef<HTMLTextAreaElement>(null);
  const problem = answer && !answer.ok ? answer : null;

  useEffect(() => {
    if (problem) did.current?.focus();
    else if (answer) status.current?.focus();
  }, [answer, problem]);

  if (!isOpen) {
    return (
      answer?.ok && (
        <div ref={status} tabIndex={-1} className="outline-none">
          <Notice tone="success">{answer.message}</Notice>
        </div>
      )
    );
  }

  return (
    <section aria-labelledby="check-in-heading" className="rounded-xl bg-surface p-5 sm:p-6">
      <h2 id="check-in-heading" className={sectionHeading}>
        Quick check-in
      </h2>
      <p className="mt-1 text-muted">Two questions. Only your group can read the answers.</p>
      <form action={send} noValidate className="mt-4 grid grid-cols-1 gap-4">
        <input type="hidden" name="projectId" value={projectId} />
        <div>
          <label htmlFor="check-in-did" className={fieldLabel}>
            What did you do lately?
          </label>
          <textarea
            ref={did}
            id="check-in-did"
            name="did"
            rows={2}
            required
            maxLength={CHECK_IN_MAX}
            defaultValue={problem?.typed?.did}
            aria-invalid={problem ? true : undefined}
            aria-describedby={problem ? "check-in-error" : undefined}
            className={`mt-2 field-sizing-content ${textInput}`}
          />
        </div>
        <div>
          <label htmlFor="check-in-blockers" className={fieldLabel}>
            Is anything blocking you? <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id="check-in-blockers"
            name="blockers"
            rows={1}
            maxLength={CHECK_IN_MAX}
            defaultValue={problem?.typed?.blockers}
            className={`mt-2 field-sizing-content ${textInput}`}
          />
        </div>
        {problem && (
          <Notice tone="error" id="check-in-error">
            {problem.message}
          </Notice>
        )}
        <button type="submit" disabled={sending} className={`${primaryButton} w-full sm:w-fit`}>
          {sending ? "Saving…" : "Check in"}
        </button>
      </form>
    </section>
  );
}
