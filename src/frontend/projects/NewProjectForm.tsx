"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createProjectAction, type CreateProjectState } from "@/middle/projects/actions";
import { errorBanner, fieldError, primaryButton, secondaryButton, textInput } from "@/frontend/shared/styles";

const INITIAL_STATE: CreateProjectState = {};

export function NewProjectForm() {
  const [state, formAction, pending] = useActionState(createProjectAction, INITIAL_STATE);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="mt-8 grid gap-6" noValidate>
      {state.error && (
        <p role="alert" className={errorBanner}>
          {state.error}
        </p>
      )}

      <div>
        <label htmlFor="name" className="block font-medium">
          Project name
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          maxLength={120}
          autoComplete="off"
          autoFocus
          defaultValue={state.values?.name}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? "name-error" : undefined}
          placeholder="Civil War podcast"
          className={`mt-2 ${textInput}`}
        />
        {errors.name && (
          <p id="name-error" className={fieldError}>
            {errors.name}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="className" className="block font-medium">
          Class <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id="className"
          name="className"
          type="text"
          maxLength={120}
          autoComplete="off"
          defaultValue={state.values?.className}
          aria-invalid={errors.className ? true : undefined}
          aria-describedby={errors.className ? "className-error" : undefined}
          placeholder="AP US History, period 3"
          className={`mt-2 ${textInput}`}
        />
        {errors.className && (
          <p id="className-error" className={fieldError}>
            {errors.className}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="dueDate" className="block font-medium">
          Due date <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id="dueDate"
          name="dueDate"
          type="date"
          defaultValue={state.values?.dueDate}
          aria-invalid={errors.dueDate ? true : undefined}
          aria-describedby={errors.dueDate ? "dueDate-error" : undefined}
          className={`mt-2 ${textInput} sm:max-w-xs`}
        />
        {errors.dueDate && (
          <p id="dueDate-error" className={fieldError}>
            {errors.dueDate}
          </p>
        )}
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link href="/projects" className={secondaryButton}>
          Cancel
        </Link>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Creating…" : "Create project"}
        </button>
      </div>
    </form>
  );
}
