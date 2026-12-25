"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { addFoundTasksAction } from "@/middle/rubric/actions";
import { readRubric, type FoundTask } from "@/middle/rubric/read";
import { boardHref } from "@/middle/tasks/board";
import { TASK_TITLE_MAX } from "@/middle/tasks/validation";
import { FormStatus } from "@/frontend/shared/FormStatus";
import { fieldLabel, primaryButton, sectionHeading, smallButton, textInput, textLink } from "@/frontend/shared/styles";
import { SIZE_LABELS } from "@/frontend/tasks/labels";
import { SizeNote } from "@/frontend/tasks/SizeNote";

const TEXT_MAX = 20_000;
const SIZES = ["S", "M", "L"] as const;

type Choice = FoundTask & { isKept: boolean };

export function RubricForm({ projectId }: { projectId: string }) {
  const [text, setText] = useState("");
  // Null until the button was pressed.
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  // Only when the list appears, not while somebody edits it.
  const hasList = choices !== null;
  useEffect(() => {
    if (hasList) heading.current?.focus();
  }, [hasList]);

  if (choices && choices.length > 0) {
    return <ChoiceList projectId={projectId} choices={choices} setChoices={setChoices} heading={heading} />;
  }

  return (
    <form
      className="mt-3"
      onSubmit={(event) => {
        event.preventDefault();
        setChoices(readRubric(text).map((task) => ({ ...task, isKept: true })));
      }}
    >
      <p className="text-lg text-muted">
        Paste the rubric or the assignment, and get a list of tasks to start from. The text stays on your device.
      </p>
      <label htmlFor="rubric-text" className={`${fieldLabel} mt-6`}>
        Rubric or assignment
      </label>
      <textarea
        id="rubric-text"
        rows={12}
        required
        maxLength={TEXT_MAX}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setChoices(null);
        }}
        placeholder={"Introduction (10 points): states the question\nResearch (30 points): at least four sources\nPoster (20 points)"}
        className={`mt-2 ${textInput}`}
      />
      <p role="status" className="font-medium text-bad">
        {choices && <span className="mt-3 block">No tasks found. Put each one on its own line, then try again.</span>}
      </p>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <button type="submit" className={primaryButton}>
          Find the tasks
        </button>
        <Link
          href={boardHref(projectId)}
          transitionTypes={["back"]}
          className={`${textLink} flex min-h-11 items-center justify-center sm:px-3`}
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}

function ChoiceList({
  projectId,
  choices,
  setChoices,
  heading,
}: {
  projectId: string;
  choices: Choice[];
  setChoices: (choices: Choice[] | null) => void;
  heading: React.RefObject<HTMLHeadingElement | null>;
}) {
  const [answer, save, isSaving] = useActionState(addFoundTasksAction, null);
  const kept = choices.filter(({ isKept }) => isKept).length;
  const change = (index: number, changes: Partial<Choice>) =>
    setChoices(choices.map((choice, place) => (place === index ? { ...choice, ...changes } : choice)));

  return (
    <form
      action={save}
      className="mt-6"
      // Keeps what was changed here on the page when saving didn't work.
      onSubmit={(event) => {
        event.preventDefault();
        const typed = new FormData(event.currentTarget);
        startTransition(() => save(typed));
      }}
    >
      <input type="hidden" name="projectId" value={projectId} />
      <h3 ref={heading} tabIndex={-1} className={`${sectionHeading} outline-none`}>
        {choices.length === 1 ? "1 task found" : `${choices.length} tasks found`}
      </h3>
      <p className="mt-2 text-muted">
        Change the names and sizes, and leave out what isn&rsquo;t a task. Your group agrees to the sizes on the board.
      </p>

      <ul className="mt-4 divide-y divide-border">
        {choices.map(({ title, details, size, guess, isKept }, index) => (
          <li key={index} className="flex items-start gap-3 py-4">
            <label className="flex h-12 w-11 shrink-0 cursor-pointer items-center justify-center">
              <span className="sr-only">Add “{title}”</span>
              <input
                type="checkbox"
                checked={isKept}
                onChange={(event) => change(index, { isKept: event.target.checked })}
                className="h-6 w-6 cursor-pointer accent-(--primary)"
              />
            </label>
            {/* What is left out isn't sent. */}
            <fieldset disabled={!isKept} className="min-w-0 flex-1 disabled:opacity-50">
              <input type="hidden" name="details" value={details} />
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  name="title"
                  aria-label={`Name of task ${index + 1}`}
                  required
                  maxLength={TASK_TITLE_MAX}
                  value={title}
                  onChange={(event) => change(index, { title: event.target.value, guess: null })}
                  className={textInput}
                />
                <select
                  name="size"
                  aria-label={`Size of task ${index + 1}`}
                  value={size}
                  onChange={(event) => change(index, { size: event.target.value as FoundTask["size"], guess: null })}
                  className={`${textInput} sm:w-48 sm:shrink-0`}
                >
                  {SIZES.map((option) => (
                    <option key={option} value={option}>
                      {SIZE_LABELS[option].name}, {SIZE_LABELS[option].points}
                    </option>
                  ))}
                </select>
              </div>
              {details && <p className="mt-2 text-sm break-words whitespace-pre-line text-muted">{details}</p>}
              {guess && (
                <p className="mt-2 text-sm text-muted">
                  <SizeNote guess={guess} />
                </p>
              )}
            </fieldset>
          </li>
        ))}
      </ul>

      <FormStatus answer={answer} />
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <button type="submit" disabled={isSaving || kept === 0} className={primaryButton}>
          {isSaving ? "Adding…" : kept === 1 ? "Add 1 task" : `Add ${kept} tasks`}
        </button>
        <button type="button" onClick={() => setChoices(null)} className={`${smallButton} min-h-12`}>
          Change the text
        </button>
      </div>
    </form>
  );
}
