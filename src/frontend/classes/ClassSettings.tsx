"use client";

import { useActionState } from "react";
import { deleteClassAction, saveClassAction } from "@/middle/classes/actions";
import { PRESETS, type Preset } from "@/middle/classes/presets";
import { CLASS_NAME_MAX } from "@/middle/projects/validation";
import { SIGNAL_LABELS } from "@/middle/report/sentences";
import type { SignalName } from "@/middle/report/types";
import { AskFirst } from "@/frontend/projects/settings/AskFirst";
import { FormStatus } from "@/frontend/shared/FormStatus";
import { SettingsSection } from "@/frontend/shared/SettingsSection";
import { dangerButton, fieldLabel, primaryButton, textInput } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";

export function ClassSettings({ id, name, presetId, groups }: { id: string; name: string; presetId: string; groups: unknown[] }) {
  const [saved, save] = useActionState(saveClassAction, null);
  const [deleted, remove] = useActionState(deleteClassAction, null);

  return (
    <div className="mt-16 border-t-2 border-border pt-10">
      <SettingsSection id="class-settings" title="Class settings">
        <form action={save} noValidate>
          <input type="hidden" name="classId" value={id} />
          <label htmlFor="class-name" className={fieldLabel}>
            Name
          </label>
          <input id="class-name" name="name" defaultValue={name} maxLength={CLASS_NAME_MAX} className={`mt-2 ${textInput}`} />

          <fieldset className="mt-8">
            <legend className={fieldLabel}>What counts the most</legend>
            <p className="mt-1 text-muted">
              For groups that join from now on. Groups in the class keep what they started with, and students see these
              numbers in their report.
            </p>
            <div className="mt-3 divide-y divide-border">
              {PRESETS.map((preset) => (
                <PresetChoice key={preset.id} preset={preset} isChosen={preset.id === presetId} />
              ))}
            </div>
          </fieldset>
          <FormStatus answer={saved} />
          <SubmitButton pendingText="Saving…" className={`${primaryButton} mt-5`}>
            Save changes
          </SubmitButton>
        </form>
      </SettingsSection>

      <SettingsSection id="delete-class" title="Delete">
        <AskFirst label="Delete this class">
          <p>
            {groups.length > 0
              ? "The groups keep their projects, but you won’t see them anymore. What was turned in stays behind the links you got."
              : "There are no groups in it."}{" "}
            This can&rsquo;t be undone.
          </p>
          <form action={remove} className="mt-4">
            <input type="hidden" name="classId" value={id} />
            <SubmitButton pendingText="Deleting…" className={dangerButton}>
              Delete the class
            </SubmitButton>
          </form>
          <FormStatus answer={deleted} />
        </AskFirst>
      </SettingsSection>
    </div>
  );
}

function PresetChoice({ preset, isChosen }: { preset: Preset; isChosen: boolean }) {
  const { id, name, about, weights } = preset;
  const signals = Object.keys(SIGNAL_LABELS) as SignalName[];

  return (
    <label className="flex cursor-pointer gap-3 py-4">
      <input type="radio" name="preset" value={id} defaultChecked={isChosen} className="mt-1 h-5 w-5 shrink-0 accent-foreground" />
      <span className="min-w-0">
        <span className="block font-semibold">{name}</span>
        <span className="block">{about}</span>
        <span className="mt-1 block text-sm text-muted">
          {/* The space before a number doesn't break, so none of them stands alone on a line. */}
          {signals.map((signal) => `${SIGNAL_LABELS[signal]}\u00a0${weights[signal]}%`).join(", ")}
        </span>
      </span>
    </label>
  );
}
