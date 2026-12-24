"use client";

import Link from "next/link";
import { useActionState } from "react";
import { deleteAccountAction, type DeleteAccountState } from "@/middle/account/actions";
import { Notice } from "@/frontend/shared/Notice";
import { dangerButton, fieldError, fieldLabel, textInput, textLink } from "@/frontend/shared/styles";

const INITIAL_STATE: DeleteAccountState = {};

export function DeleteAccountForm() {
  const [state, formAction, pending] = useActionState(deleteAccountAction, INITIAL_STATE);

  return (
    <form action={formAction} noValidate>
      {state.failure && (
        <div className="mb-6">
          <Notice tone="error">
            {state.failure} Please try again in a few minutes. If it keeps failing,{" "}
            <Link href="/feedback" className={textLink}>
              tell us
            </Link>
            .
          </Notice>
        </div>
      )}

      <label htmlFor="confirm" className={fieldLabel}>
        Type DELETE to confirm
      </label>
      <input
        id="confirm"
        name="confirm"
        type="text"
        required
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        aria-invalid={state.typo ? true : undefined}
        aria-describedby={state.typo ? "confirm-error" : undefined}
        className={`mt-2 ${textInput} sm:max-w-xs`}
      />
      {state.typo && (
        <p id="confirm-error" role="alert" className={fieldError}>
          {state.typo}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
        <button type="submit" disabled={pending} className={dangerButton}>
          {pending ? "Deleting your account…" : "Delete my account"}
        </button>
        <Link href="/settings" className={`${textLink} inline-flex min-h-11 items-center`}>
          Keep my account
        </Link>
      </div>
    </form>
  );
}
