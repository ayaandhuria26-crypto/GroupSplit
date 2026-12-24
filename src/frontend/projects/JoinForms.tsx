"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, type ChangeEvent } from "react";
import { joinProjectAction, type JoinProjectState } from "@/middle/projects/actions";
import { tidyTypedCode } from "@/middle/projects/invite";
import { Notice } from "@/frontend/shared/Notice";
import { fieldLabel, primaryButton, textInput, textLink } from "@/frontend/shared/styles";

const INITIAL_STATE: JoinProjectState = {};

// Typing a code by hand, or pasting the code or the whole link.
export function JoinCodeForm({ autoFocus = false }: { autoFocus?: boolean }) {
  const [state, formAction, pending] = useActionState(joinProjectAction, INITIAL_STATE);
  const input = useRef<HTMLInputElement>(null);

  // Back to the box after a problem, ready to fix the code.
  useEffect(() => {
    if (state.error) input.current?.focus();
  }, [state]);

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      <div>
        <label htmlFor="code" className={fieldLabel}>
          Invite code
        </label>
        <input
          ref={input}
          id="code"
          name="code"
          type="text"
          required
          autoFocus={autoFocus}
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          placeholder="7F3A-09BC"
          defaultValue={state.code}
          onChange={tidyWhileTyping}
          onBlur={(event) => tidy(event.currentTarget)}
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "code-hint code-error" : "code-hint"}
          className={`mt-2 ${textInput} display text-2xl tracking-wide uppercase placeholder:opacity-60 sm:max-w-xs`}
        />
        <p id="code-hint" className="mt-1.5 text-sm text-muted">
          You can paste the whole invite link too.
        </p>
      </div>
      {state.error && (
        <Notice tone="error" id="code-error">
          {state.error}
        </Notice>
      )}
      {state.alreadyIn && (
        <Notice tone="info">
          You&rsquo;re already in {state.alreadyIn.name}.{" "}
          <Link href={`/projects/${state.alreadyIn.id}`} className={textLink}>
            Open it
          </Link>
        </Notice>
      )}
      <div>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Joining…" : "Join project"}
        </button>
      </div>
    </form>
  );
}

// Only changes the text while someone adds to the end of it. Deleting, or fixing
// a letter in the middle, is left alone so the cursor never jumps.
function tidyWhileTyping({ currentTarget: box, nativeEvent }: ChangeEvent<HTMLInputElement>) {
  const { inputType = "", isComposing = false } = nativeEvent as InputEvent;
  if (inputType.startsWith("delete") || isComposing || box.selectionStart !== box.value.length) return;
  tidy(box);
}

function tidy(box: HTMLInputElement) {
  const tidied = tidyTypedCode(box.value);
  if (tidied !== box.value) box.value = tidied;
}

// Confirming a code that arrived in an invite link.
export function JoinConfirmForm({ code }: { code: string }) {
  const [state, formAction, pending] = useActionState(joinProjectAction, INITIAL_STATE);

  return (
    <form action={formAction} className="mt-8 grid gap-4">
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="fromLink" value="yes" />
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <div>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Joining…" : "Join this project"}
        </button>
      </div>
    </form>
  );
}
