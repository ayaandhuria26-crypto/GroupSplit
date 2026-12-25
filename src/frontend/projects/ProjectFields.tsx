"use client";

import { useState } from "react";
import { schoolDay } from "@/middle/projects/schoolDay";
import { dueDateShortcuts, type NewProjectFieldErrors } from "@/middle/projects/validation";
import { fieldError, fieldLabel, smallButton, textInput } from "@/frontend/shared/styles";

type Values = { name: string; className: string; dueDate: string };

// The questions about a project, for starting one and for changing it later.
export function ProjectFields({
  values,
  errors = {},
  autoFocus = false,
  inClass = false,
}: {
  values?: Values;
  errors?: NewProjectFieldErrors;
  autoFocus?: boolean;
  // A project in a teacher's class has the name of that class.
  inClass?: boolean;
}) {
  return (
    <>
      <div>
        <label htmlFor="name" className={fieldLabel}>
          Project name
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          maxLength={120}
          autoComplete="off"
          autoFocus={autoFocus}
          defaultValue={values?.name}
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

      {inClass ? (
        <input type="hidden" name="className" value={values?.className} />
      ) : (
        <div>
          <label htmlFor="className" className={fieldLabel}>
            Class <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id="className"
            name="className"
            type="text"
            maxLength={120}
            autoComplete="off"
            defaultValue={values?.className}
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
      )}

      <DueDateField initialDate={values?.dueDate ?? ""} error={errors.dueDate} />
    </>
  );
}

function DueDateField({ initialDate, error }: { initialDate: string; error?: string }) {
  const [date, setDate] = useState(initialDate);
  const today = schoolDay(new Date());
  // While someone types a year, the date is in the year 2 or 20 for a moment.
  const alreadyPassed = date > "1000" && date < today;

  return (
    <div>
      <label htmlFor="dueDate" className={fieldLabel}>
        Due date <span className="font-normal text-muted">(optional)</span>
      </label>
      <input
        id="dueDate"
        name="dueDate"
        type="date"
        value={date}
        onChange={(event) => setDate(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "dueDate-hint dueDate-error" : "dueDate-hint"}
        className={`mt-2 ${textInput} sm:max-w-xs`}
      />
      <div role="group" aria-label="Quick due dates" className="mt-2 flex flex-wrap gap-2">
        {dueDateShortcuts(today).map((shortcut) => (
          <button
            key={shortcut.label}
            type="button"
            aria-pressed={date === shortcut.date}
            onClick={() => setDate(shortcut.date)}
            className={`${smallButton} aria-pressed:bg-highlight aria-pressed:outline-2 aria-pressed:outline-foreground`}
          >
            {shortcut.label}
          </button>
        ))}
      </div>
      <p id="dueDate-hint" role="status" className="text-sm font-medium not-empty:mt-2">
        {alreadyPassed && "That date has already passed. If it’s right, you can leave it."}
      </p>
      {error && (
        <p id="dueDate-error" className={fieldError}>
          {error}
        </p>
      )}
    </div>
  );
}
