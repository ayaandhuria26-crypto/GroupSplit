"use client";

import { useActionState } from "react";
import { saveDetailsAction, type DetailsState } from "@/middle/projects/settings/actions";
import type { ProjectSettings } from "@/middle/projects/settings/buildSettings";
import { Notice } from "@/frontend/shared/Notice";
import { primaryButton } from "@/frontend/shared/styles";
import { ProjectFields } from "../ProjectFields";

const INITIAL_STATE: DetailsState = {};

export function DetailsForm({ settings }: { settings: Pick<ProjectSettings, "id" | "name" | "className" | "dueDate"> }) {
  const [state, formAction, pending] = useActionState(saveDetailsAction, INITIAL_STATE);
  const saved = { name: settings.name, className: settings.className ?? "", dueDate: settings.dueDate ?? "" };

  return (
    <form action={formAction} className="grid gap-6" noValidate>
      <input type="hidden" name="projectId" value={settings.id} />
      <ProjectFields values={state.values ?? saved} errors={state.fieldErrors} />

      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.saved && !pending && <Notice tone="success">Saved.</Notice>}
      <div>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
