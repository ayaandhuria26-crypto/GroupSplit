"use client";

import { useActionState } from "react";
import { saveNameAction, type SaveNameState } from "@/middle/account/actions";
import { NAME_MAX } from "@/middle/account/name";
import { CheckIcon } from "@/frontend/shared/icons";
import { fieldError, fieldLabel, primaryButton, textInput } from "@/frontend/shared/styles";

const INITIAL_STATE: SaveNameState = {};

export function NameForm({ name }: { name: string }) {
  const [state, formAction, pending] = useActionState(saveNameAction, INITIAL_STATE);

  return (
    <form action={formAction} noValidate>
      <label htmlFor="name" className={fieldLabel}>
        The name your group sees
      </label>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        <input
          id="name"
          name="name"
          type="text"
          required
          maxLength={NAME_MAX}
          autoComplete="name"
          defaultValue={state.name ?? name}
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "name-error" : undefined}
          className={textInput}
        />
        <button type="submit" disabled={pending} className={`${primaryButton} shrink-0`}>
          {pending ? "Saving…" : "Save name"}
        </button>
      </div>
      {state.error && (
        <p id="name-error" role="alert" className={fieldError}>
          {state.error}
        </p>
      )}
      {/* Always on the page, so screen readers notice when the text appears. */}
      <p role="status" className="flex items-center gap-1.5 font-semibold text-good not-empty:mt-2">
        {state.saved && !pending && (
          <>
            <CheckIcon className="h-4 w-4" />
            Name saved
          </>
        )}
      </p>
    </form>
  );
}
