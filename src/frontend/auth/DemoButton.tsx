"use client";

import { useActionState, type ReactNode } from "react";
import { enterDemoAction, type EnterDemoState } from "@/middle/demo/actions";
import { Notice } from "@/frontend/shared/Notice";

const INITIAL_STATE: EnterDemoState = {};

// Opens the demo with one press, on a server where it needs no password.
export function DemoButton({ className, children }: { className: string; children: ReactNode }) {
  const [state, openDemo, isOpening] = useActionState(enterDemoAction, INITIAL_STATE);

  return (
    <form action={openDemo} className="grid gap-3">
      <button type="submit" disabled={isOpening} className={`${className} min-w-40 justify-self-start`}>
        {isOpening ? "Opening…" : children}
      </button>
      {state.error && !isOpening && (
        <div className="max-w-md rounded-lg bg-background">
          <Notice tone="error">{state.error}</Notice>
        </div>
      )}
    </form>
  );
}
