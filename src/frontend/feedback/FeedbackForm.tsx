"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { sendFeedbackAction, type FeedbackState } from "@/middle/feedback/actions";
import type { CameFrom } from "@/middle/feedback/cameFrom";
import { FEEDBACK_MAX } from "@/middle/feedback/limits";
import { Notice } from "@/frontend/shared/Notice";
import { fieldLabel, primaryButton, textInput } from "@/frontend/shared/styles";

const INITIAL_STATE: FeedbackState = {};

export function FeedbackForm({ cameFrom }: { cameFrom: CameFrom | null }) {
  const [state, formAction, pending] = useActionState(sendFeedbackAction, INITIAL_STATE);
  const thanks = useRef<HTMLDivElement>(null);
  const message = useRef<HTMLTextAreaElement>(null);

  // The form disappears once it's sent, so the keyboard needs a new place to be.
  useEffect(() => {
    if (state.sent) thanks.current?.focus();
    if (state.error) message.current?.focus();
  }, [state]);

  if (state.sent) {
    return (
      <div ref={thanks} tabIndex={-1} className="outline-none">
        <Notice tone="success">Thanks! Your feedback was sent.</Notice>
        <Link href={cameFrom?.path ?? "/projects"} className={`${primaryButton} mt-6`}>
          {cameFrom ? "Back to where you were" : "Go to your projects"}
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="grid gap-7" noValidate>
      <div>
        <label htmlFor="page" className={fieldLabel}>
          Which page is it about? <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id="page"
          name="page"
          type="text"
          maxLength={200}
          placeholder="Tasks"
          defaultValue={state.page ?? cameFrom?.name}
          className={`mt-2 ${textInput}`}
        />
      </div>
      <div>
        <label htmlFor="body" className={fieldLabel}>
          What happened, or what would make it better?
        </label>
        <textarea
          ref={message}
          id="body"
          name="body"
          rows={5}
          required
          maxLength={FEEDBACK_MAX}
          defaultValue={state.body}
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "feedback-error" : undefined}
          className={`mt-2 ${textInput}`}
        />
      </div>
      {state.error && (
        <Notice tone="error" id="feedback-error">
          {state.error}
        </Notice>
      )}
      <div>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Sending…" : "Send feedback"}
        </button>
      </div>
    </form>
  );
}
