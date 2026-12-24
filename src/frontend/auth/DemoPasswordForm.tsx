"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { enterDemoAction, type EnterDemoState } from "@/middle/demo/actions";
import { Notice } from "@/frontend/shared/Notice";
import { fieldLabel, primaryButton, smallButton, textInput } from "@/frontend/shared/styles";

const INITIAL_STATE: EnterDemoState = {};

export function DemoPasswordForm() {
  const [state, formAction, pending] = useActionState(enterDemoAction, INITIAL_STATE);
  const [visible, setVisible] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // The last answer says nothing about the try that is on its way.
  const error = pending ? undefined : state.error;

  // Back to the box after a problem, ready for the next try.
  useEffect(() => {
    if (state.error) input.current?.focus();
  }, [state]);

  return (
    <form action={formAction} className="mt-8 grid gap-5" noValidate>
      <div>
        <label htmlFor="password" className={fieldLabel}>
          Demo password
        </label>
        <div className="mt-2 flex gap-2 sm:max-w-md">
          <input
            ref={input}
            id="password"
            name="password"
            type={visible ? "text" : "password"}
            required
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "password-error" : undefined}
            className={textInput}
          />
          <button
            type="button"
            aria-controls="password"
            aria-label={visible ? "Hide the password" : "Show the password"}
            onClick={() => setVisible(!visible)}
            className={`${smallButton} w-18 shrink-0`}
          >
            {visible ? "Hide" : "Show"}
          </button>
        </div>
      </div>

      {error && (
        <Notice tone="error" id="password-error">
          {error}
        </Notice>
      )}

      <div>
        <button type="submit" disabled={pending} className={`${primaryButton} w-full sm:w-fit sm:min-w-56`}>
          {pending ? "Making your project…" : "Open the demo"}
        </button>
        <p className="mt-3 text-sm text-muted">
          This takes a few seconds, because everyone gets their own project. It disappears after a day, and once you sign
          out you can&rsquo;t get back into it.
        </p>
      </div>
    </form>
  );
}
