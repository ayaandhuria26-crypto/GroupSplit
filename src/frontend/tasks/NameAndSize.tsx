"use client";

import { useRef, useState } from "react";
import { guessSize, secondOpinion } from "@/middle/sizes/guess";
import type { TaskFieldErrors } from "@/middle/tasks/validation";
import type { TaskSize } from "@/middle/tasks/types";
import { fieldError, fieldLabel, textInput } from "@/frontend/shared/styles";
import { SIZE_LABELS } from "./labels";
import { SizeNote } from "./SizeNote";

const SIZES = ["S", "M", "L"] as const;
// The AI looks at the name after a short break in the typing, not at every letter.
const BREAK = 400;

// The name of a task and its size. While nobody has picked a size, the AI picks one
// that fits the name. After that it leaves the size alone, and only says something
// when it's far off.
export function NameAndSize({
  title,
  size,
  isNew,
  isSizeFixed,
  errors,
}: {
  title: string;
  size: TaskSize;
  isNew: boolean;
  isSizeFixed: boolean;
  errors: TaskFieldErrors;
}) {
  const [name, setName] = useState(title);
  const [picked, setPicked] = useState(title === "" && size === "M" ? null : size);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);

  const guess = picked ? secondOpinion(name, picked) : guessSize(name);
  const chosen = picked ?? guess?.size ?? "M";

  return (
    <>
      <div>
        <label htmlFor="title" className={fieldLabel}>
          Task
        </label>
        <input
          id="title"
          name="title"
          type="text"
          required
          maxLength={200}
          autoComplete="off"
          autoFocus={isNew}
          defaultValue={title}
          onChange={({ target }) => {
            clearTimeout(typing.current);
            typing.current = setTimeout(() => setName(target.value), BREAK);
          }}
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={errors.title ? "title-error" : undefined}
          placeholder="Research sources for the intro"
          className={`mt-2 ${textInput}`}
        />
        {errors.title && (
          <p id="title-error" className={fieldError}>
            {errors.title}
          </p>
        )}
      </div>

      {isSizeFixed ? (
        <div>
          <p className={fieldLabel}>Size</p>
          <input type="hidden" name="size" value={size} />
          <p className="mt-1">
            {SIZE_LABELS[size].name}, {SIZE_LABELS[size].points}.{" "}
            <span className="text-muted">Your teacher set this, so it can&rsquo;t be changed here.</span>
          </p>
        </div>
      ) : (
        <fieldset aria-invalid={errors.size ? true : undefined} aria-describedby={errors.size ? "size-error" : undefined}>
          <legend className={fieldLabel}>Size</legend>
          <p className="mt-1 text-sm text-muted">The whole group has to agree to it.</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {SIZES.map((option) => (
              <label
                key={option}
                className="size-card flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-input px-2 py-3 has-checked:border-foreground has-checked:bg-highlight has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring sm:flex-row sm:gap-4 sm:px-4"
              >
                <input
                  type="radio"
                  name="size"
                  value={option}
                  checked={chosen === option}
                  onChange={() => setPicked(option)}
                  // Also when it was the AI's pick already: from then on it's theirs.
                  onClick={() => setPicked(option)}
                  className="sr-only"
                />
                <span className="display text-2xl sm:w-6">{option}</span>
                <span className="text-center text-sm sm:text-left">
                  <span className="block font-semibold">{SIZE_LABELS[option].name}</span>
                  <span className="block text-muted">{SIZE_LABELS[option].points}</span>
                </span>
              </label>
            ))}
          </div>
          <div role="status">
            {guess && (
              <p key={guess.because.join(" ")} className="mt-2 text-sm text-muted">
                {picked ? (
                  <SizeNote guess={guess} says="would call this" />
                ) : (
                  <>
                    <SizeNote guess={guess} /> Change it if that&rsquo;s wrong.
                  </>
                )}
              </p>
            )}
          </div>
          {errors.size && (
            <p id="size-error" className={fieldError}>
              {errors.size}
            </p>
          )}
        </fieldset>
      )}
    </>
  );
}
