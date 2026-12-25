"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { createProjectAction, type CreateProjectState } from "@/middle/projects/actions";
import { Notice } from "@/frontend/shared/Notice";
import { primaryButton, secondaryButton } from "@/frontend/shared/styles";
import { ProjectFields } from "./ProjectFields";

const INITIAL_STATE: CreateProjectState = {};

export function NewProjectForm() {
  const [state, formAction, pending] = useActionState(createProjectAction, INITIAL_STATE);
  const form = useRef<HTMLFormElement>(null);

  // Jump to the first problem, so it's read out and easy to fix.
  useEffect(() => {
    if (state.fieldErrors) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  return (
    <form ref={form} action={formAction} className="grid gap-7" noValidate>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <ProjectFields values={state.values} errors={state.fieldErrors} autoFocus />

      <p className="rounded-lg bg-highlight px-4 py-3">
        <strong>Good to know:</strong> writing counts from the moment a Google Doc or Slides file is linked, not before.
        Other work, like filming or building, isn&rsquo;t tracked by itself, so add it as a task.
      </p>

      <div className="flex flex-col-reverse gap-2 sm:flex-row-reverse sm:justify-end">
        <Link href="/projects" transitionTypes={["back"]} className={secondaryButton}>
          Cancel
        </Link>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Creating…" : "Create project"}
        </button>
      </div>
    </form>
  );
}
