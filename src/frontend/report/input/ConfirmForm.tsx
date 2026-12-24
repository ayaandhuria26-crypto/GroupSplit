"use client";

import { useActionState, useEffect, useRef } from "react";
import { confirmReportAction, type ConfirmState } from "@/middle/report/input/actions";
import type { GroupAnswer } from "@/middle/report/input/confirmations";
import { Notice } from "@/frontend/shared/Notice";
import { primaryButton, secondaryButton, textLink } from "@/frontend/shared/styles";

const INITIAL_STATE: ConfirmState = {};

// seen is what this page shows, so the server can tell when a yes would be
// about older numbers.
export function ConfirmForm({
  projectId,
  seen,
  confirmed,
  hasText,
}: {
  projectId: string;
  seen: string[];
  confirmed: GroupAnswer["confirmed"];
  hasText: boolean;
}) {
  const [state, confirm, pending] = useActionState(confirmReportAction, INITIAL_STATE);
  const answer = useRef<HTMLDivElement>(null);

  // The button is gone after a yes, so the keyboard needs a new place to be.
  useEffect(() => {
    if (state !== INITIAL_STATE && document.activeElement === document.body) answer.current?.focus();
  }, [state]);

  return (
    <div className="mt-2 print:hidden">
      {confirmed === "yes" ? (
        <p>
          If you find something wrong after all,{" "}
          <a href="#report-comment" className={textLink}>
            write a comment
          </a>
          .
        </p>
      ) : (
        <form action={confirm}>
          <input type="hidden" name="projectId" value={projectId} />
          {seen.map((value) => (
            <input key={value} type="hidden" name="seen" value={value} />
          ))}
          <p>
            Look at everyone&rsquo;s percent
            {hasText && (
              <>
                {" and at the "}
                <a href="#marked-text" className={textLink}>
                  marked text
                </a>
              </>
            )}
            . If something is wrong or missing, write what it is.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className={primaryButton}>
              {pending ? "Checking…" : "Yes, this looks right"}
            </button>
            <a href="#report-comment" className={secondaryButton}>
              Something&rsquo;s wrong
            </a>
          </div>
        </form>
      )}
      <div ref={answer} tabIndex={-1} className="mt-4 outline-none empty:hidden">
        {state.error ? <Notice tone="error">{state.error}</Notice> : confirmed === "yes" && <Notice tone="success">You said this looks right.</Notice>}
      </div>
    </div>
  );
}
