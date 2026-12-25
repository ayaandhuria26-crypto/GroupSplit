"use client";

import { useActionState, useEffect, useRef } from "react";
import { saveDetailsAction, type DetailsState } from "@/middle/projects/settings/actions";
import type { ProjectSettings } from "@/middle/projects/settings/buildSettings";
import { Notice } from "@/frontend/shared/Notice";
import { primaryButton } from "@/frontend/shared/styles";
import { ProjectFields } from "../ProjectFields";

const INITIAL_STATE: DetailsState = {};
const FIELDS = ["name", "className", "dueDate"] as const;

export function DetailsForm({
  settings,
  color,
  inClass,
}: {
  settings: Pick<ProjectSettings, "id" | "name" | "className" | "dueDate">;
  // The highlighter of the person looking at the page.
  color: string;
  inClass: boolean;
}) {
  const [state, formAction, pending] = useActionState(saveDetailsAction, INITIAL_STATE);
  const saved = { name: settings.name, className: settings.className ?? "", dueDate: settings.dueDate ?? "" };
  const before = useRef(saved);

  // Whoever changed something marks it with their own highlighter, once.
  useEffect(() => {
    if (pending) before.current = saved;
    if (pending || !state.saved) return;

    const changed = FIELDS.find((field) => saved[field] !== before.current[field]);
    const place = changed && document.getElementById(changed);
    place?.classList.add("just-saved", color);
    return () => place?.classList.remove("just-saved", color);
  }, [state, pending]);

  return (
    <form action={formAction} className="grid gap-6" noValidate>
      <input type="hidden" name="projectId" value={settings.id} />
      <ProjectFields values={state.values ?? saved} errors={state.fieldErrors} inClass={inClass} />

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
