"use client";

import { useActionState } from "react";
import { joinProjectAction, type JoinProjectState } from "@/middle/projects/actions";
import { errorBanner, primaryButton, textInput } from "@/frontend/shared/styles";

const INITIAL_STATE: JoinProjectState = {};

// Typing a code by hand on /join.
export function JoinCodeForm() {
  const [state, formAction, pending] = useActionState(joinProjectAction, INITIAL_STATE);

  return (
    <form action={formAction} className="mt-8 grid gap-4" noValidate>
      <div>
        <label htmlFor="code" className="block font-medium">
          Invite code
        </label>
        <input
          id="code"
          name="code"
          type="text"
          required
          autoFocus
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={20}
          placeholder="7F3A-09BC"
          defaultValue={state.code}
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "code-error" : undefined}
          className={`mt-2 ${textInput} font-mono text-lg tracking-widest uppercase sm:max-w-xs`}
        />
      </div>
      {state.error && (
        <p id="code-error" role="alert" className={errorBanner}>
          {state.error}
        </p>
      )}
      <div>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Joining…" : "Join project"}
        </button>
      </div>
    </form>
  );
}

// Confirming a code that arrived in an invite link.
export function JoinConfirmForm({ code }: { code: string }) {
  const [state, formAction, pending] = useActionState(joinProjectAction, INITIAL_STATE);

  return (
    <form action={formAction} className="mt-8 grid gap-4">
      <input type="hidden" name="code" value={code} />
      {state.error && (
        <p role="alert" className={errorBanner}>
          {state.error}
        </p>
      )}
      <div>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Joining…" : "Join this project"}
        </button>
      </div>
    </form>
  );
}
