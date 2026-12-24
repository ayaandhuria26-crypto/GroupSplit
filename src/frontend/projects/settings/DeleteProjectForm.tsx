"use client";

import { useActionState } from "react";
import { deleteProjectAction, type DeleteProjectState } from "@/middle/projects/settings/actions";
import type { ProjectSettings } from "@/middle/projects/settings/buildSettings";
import { dangerButton, fieldError, fieldLabel, textInput } from "@/frontend/shared/styles";

const INITIAL_STATE: DeleteProjectState = {};

export function DeleteProjectForm({
  settings,
}: {
  settings: Pick<ProjectSettings, "id" | "status" | "people" | "taskCount" | "fileCount">;
}) {
  const [state, formAction, pending] = useActionState(deleteProjectAction, INITIAL_STATE);
  const { id, status, people, taskCount, fileCount } = settings;

  return (
    <form action={formAction} noValidate>
      <input type="hidden" name="projectId" value={id} />
      <p>
        This deletes the project{people.length > 1 && " for everyone in it"}: {count(taskCount, "task")},{" "}
        {count(fileCount, "linked file")} and the whole record of who wrote what. It can&rsquo;t be undone.
      </p>
      {status === "submitted" && (
        <p className="mt-2">
          Your teacher&rsquo;s link stops working, and the saved PDFs and the report behind it are deleted too.
        </p>
      )}
      <p className="mt-2">The Google files themselves stay in Google Drive.</p>

      <label htmlFor="confirm" className={`${fieldLabel} mt-5`}>
        Type DELETE to confirm
      </label>
      <input
        id="confirm"
        name="confirm"
        type="text"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        aria-invalid={state.error ? true : undefined}
        aria-describedby={state.error ? "confirm-error" : undefined}
        className={`mt-2 ${textInput} sm:max-w-xs`}
      />
      {state.error && (
        <p id="confirm-error" role="alert" className={fieldError}>
          {state.error}
        </p>
      )}
      <div className="mt-4">
        <button type="submit" disabled={pending} className={dangerButton}>
          {pending ? "Deleting…" : "Delete this project"}
        </button>
      </div>
    </form>
  );
}

function count(amount: number, thing: string): string {
  return amount === 1 ? `1 ${thing}` : `${amount} ${thing}s`;
}
