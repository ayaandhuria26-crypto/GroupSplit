"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { turnInAction, type TurnInState } from "@/middle/submission/actions";
import type { Concern } from "@/middle/submission/messages";
import { TEACHER_EMAIL_MAX } from "@/middle/submission/teacherEmail";
import { Notice } from "@/frontend/shared/Notice";
import { fieldError, fieldLabel, primaryButton, secondaryButton, smallButton, textInput, textLink } from "@/frontend/shared/styles";

const INITIAL_STATE: TurnInState = { problem: null, teacherEmail: null, goAhead: [] };
const SLOW_AFTER_MS = 15_000;

function goAheadLabel(about: Concern, fileCount: number): string {
  if (about === "suggestions") return "Turn in as it is";
  return fileCount === 1 ? "Turn in without it" : "Turn in without them";
}

export function TurnInForm({ projectId, teacherEmail }: { projectId: string; teacherEmail: string | null }) {
  const [state, turnIn, isWorking] = useActionState(turnInAction, INITIAL_STATE);
  const isSlow = useIsSlow(isWorking);
  const email = useRef<HTMLInputElement>(null);
  const answer = useRef<HTMLDivElement>(null);

  // What the last try said is out of date as soon as the next one starts.
  const problem = isWorking ? null : state.problem;
  const wrongEmail = problem?.outcome === "bad_email" ? problem.message : null;

  // The button was switched off in the meantime, so it has lost the focus.
  useEffect(() => {
    if (state.problem?.outcome === "bad_email") email.current?.focus();
    else if (state.problem) answer.current?.focus();
  }, [state]);

  if (problem?.outcome === "closed") {
    return (
      <section aria-label="Turn in" className="rounded-xl bg-surface p-5 sm:p-6">
        <div ref={answer} tabIndex={-1} className="outline-none">
          <Notice tone="info">{problem.message}</Notice>
        </div>
        {/* A normal link loads the whole page again, with everything that changed. */}
        <a href={`/projects/${projectId}/submit`} className={`${primaryButton} mt-4`}>
          Load the page again
        </a>
      </section>
    );
  }

  return (
    <section aria-labelledby="turn-in-heading" className="rounded-xl bg-surface p-5 sm:p-6">
      <h3 id="turn-in-heading" className="text-lg font-bold">
        What happens when you turn in
      </h3>
      <p className="mt-1">
        Your files are saved as PDFs, together with the report, and you get one link for your teacher. After that, nobody in
        your group can change anything. You can take it back for 30 days.
      </p>

      <form action={turnIn} noValidate className="mt-6">
        <input type="hidden" name="projectId" value={projectId} />
        {state.goAhead.map((concern) => (
          <input key={concern} type="hidden" name="goAhead" value={concern} />
        ))}
        {/* Enter in the email field presses the first button of the form. This one is
            switched off, so nobody turns in by accident. */}
        <button type="submit" disabled hidden />

        <label htmlFor="teacher-email" className={fieldLabel}>
          Your teacher&rsquo;s school email <span className="font-normal text-muted">(optional)</span>
        </label>
        <p id="teacher-email-hint" className="mt-1 text-sm text-muted">
          Your teacher signs in with it to also see each person&rsquo;s numbers and days. Nobody else who has the link can
          see those.
        </p>
        <input
          ref={email}
          id="teacher-email"
          name="teacherEmail"
          type="email"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={TEACHER_EMAIL_MAX}
          readOnly={isWorking}
          defaultValue={state.teacherEmail ?? teacherEmail ?? ""}
          aria-invalid={wrongEmail ? true : undefined}
          aria-describedby={wrongEmail ? "teacher-email-hint teacher-email-error" : "teacher-email-hint"}
          className={`mt-2 ${textInput}`}
        />
        {wrongEmail && (
          <p id="teacher-email-error" className={fieldError}>
            {wrongEmail}
          </p>
        )}

        {/* Opens to ask first. <details> works even before the page's scripts load.
            While it works there is no way back, so "Never mind" is gone. */}
        <details
          open={state.problem ? true : undefined}
          // On a phone, the question opens below the edge of the screen.
          onToggle={(event) => event.currentTarget.scrollIntoView({ block: "nearest" })}
          className="group/ask mt-6 scroll-mb-6"
        >
          <summary className={isWorking ? "hidden" : "list-none [&::-webkit-details-marker]:hidden"}>
            <span className="block group-open/ask:hidden">
              <span className={`${primaryButton} w-full`}>Turn in the project</span>
            </span>
            <span className="hidden group-open/ask:block">
              <span className={`${smallButton} -ml-4 underline decoration-2 underline-offset-4`}>Never mind</span>
            </span>
          </summary>

          <div ref={answer} tabIndex={-1} className="mt-4 grid gap-3 outline-none empty:hidden">
            {problem?.outcome === "stopped" && <Notice tone="error">{problem.message}</Notice>}
            {problem?.outcome === "ask" && (
              <Notice tone="info">
                {problem.message}
                {problem.about === "suggestions" && (
                  <ul className="mt-1">
                    {problem.files.map((file) => (
                      <li key={file.openUrl ?? file.title}>
                        {file.openUrl ? (
                          <a
                            href={file.openUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`${textLink} inline-flex min-h-11 items-center break-words`}
                          >
                            Open {file.title}
                            <span className="sr-only"> (opens in Google)</span>
                          </a>
                        ) : (
                          file.title
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Notice>
            )}
          </div>

          {!problem && !isWorking && <p className="mt-4 font-semibold">Is everyone in your group ready for this?</p>}
          <div className="mt-4 grid gap-2">
            <button type="submit" disabled={isWorking} className={primaryButton}>
              {isWorking ? "Turning in…" : problem && !wrongEmail ? "Try again" : "Yes, turn it in"}
            </button>
            {problem?.outcome === "ask" && (
              <button type="submit" name="goAhead" value={problem.about} className={secondaryButton}>
                {goAheadLabel(problem.about, problem.files.length)}
              </button>
            )}
          </div>
          {/* Always on the page, because screen readers only read out changes to something that was already there. */}
          <p role="status" className="mt-4 empty:hidden">
            {isWorking &&
              (isSlow
                ? "Still working. Long files take a little longer."
                : "Reading your files one last time, working out the report, and saving a PDF of every file. This can take up to a minute.")}
          </p>
        </details>
      </form>
    </section>
  );
}

function useIsSlow(isWorking: boolean): boolean {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    if (!isWorking) return;
    const timer = setTimeout(() => setIsSlow(true), SLOW_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setIsSlow(false);
    };
  }, [isWorking]);
  return isSlow;
}
