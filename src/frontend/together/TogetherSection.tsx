"use client";

import { useActionState } from "react";
import { answerTogetherAction, sayTogetherAction } from "@/middle/together/actions";
import type { TagView } from "@/middle/together/view";
import { formatDueDate } from "@/frontend/shared/formatDate";
import { FormStatus } from "@/frontend/shared/FormStatus";
import { fieldLabel, primaryButton, sectionHeading, smallButton, smallPrimaryButton, textInput } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";

type Props = {
  projectId: string;
  isOpen: boolean;
  today: string;
  files: { id: string; title: string }[];
  teammates: { userId: string; name: string }[];
  tags: TagView[];
};

// For when one person typed while the others helped. It only counts once the
// teammate has said yes.
export function TogetherSection({ projectId, isOpen, today, files, teammates, tags }: Props) {
  const [said, say] = useActionState(sayTogetherAction, null);
  const [answered, answer] = useActionState(answerTogetherAction, null);
  const canSay = isOpen && files.length > 0 && teammates.length > 0;
  if (!canSay && tags.length === 0) return null;

  return (
    <section id="together" aria-labelledby="together-heading" className="max-w-xl scroll-mt-8">
      <h2 id="together-heading" className={sectionHeading}>
        Worked on it together?
      </h2>
      {canSay && (
        <p className="mt-2 text-muted">
          If one of you typed while the others helped, say so here. When they confirm it, all of you share the credit for
          what you wrote in that file that day.
        </p>
      )}

      {tags.length > 0 && (
        <ul className="mt-4 divide-y divide-border">
          {tags.map((tag) => (
            <li key={tag.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-semibold break-words">{tag.text}</p>
                <p className="text-sm text-muted">
                  {formatDueDate(tag.day)}. {tag.mine === "answer" ? "Is that right?" : tag.mine === "waiting" ? "Waiting for them to confirm." : ""}
                </p>
              </div>
              {isOpen && tag.mine && (
                <form action={answer} className="flex shrink-0 gap-2">
                  <input type="hidden" name="projectId" value={projectId} />
                  <input type="hidden" name="tagId" value={tag.id} />
                  {tag.mine === "answer" && (
                    <SubmitButton name="answer" value="yes" pendingText="Saving…" className={smallPrimaryButton} label={`Yes: ${tag.text}`}>
                      Yes, we did
                    </SubmitButton>
                  )}
                  <SubmitButton name="answer" value="no" pendingText="Saving…" className={smallButton} label={`${tag.mine === "answer" ? "No" : "Remove"}: ${tag.text}`}>
                    {tag.mine === "answer" ? "No" : "Remove"}
                  </SubmitButton>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      <FormStatus answer={answered} />

      {canSay && (
        <details className="mt-4 rounded-xl bg-surface" open={said !== null && !said.ok ? true : undefined}>
          <summary className="min-h-12 cursor-pointer px-5 py-3 font-semibold">We worked on something together</summary>
          <form action={say} className="grid grid-cols-1 gap-4 px-5 pb-5">
            <input type="hidden" name="projectId" value={projectId} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="together-file" className={fieldLabel}>
                  File
                </label>
                <select id="together-file" name="fileId" className={`mt-2 ${textInput}`}>
                  {files.map((file) => (
                    <option key={file.id} value={file.id}>
                      {file.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="together-day" className={fieldLabel}>
                  Day
                </label>
                <input id="together-day" type="date" name="day" required max={today} defaultValue={today} className={`mt-2 ${textInput}`} />
              </div>
            </div>
            <fieldset>
              <legend className={fieldLabel}>With</legend>
              <div className="mt-1 flex flex-wrap gap-x-5">
                {teammates.map(({ userId, name }) => (
                  <label key={userId} className="flex min-h-11 items-center gap-2">
                    <input type="checkbox" name="teammate" value={userId} className="h-5 w-5 accent-foreground" />
                    {name}
                  </label>
                ))}
              </div>
            </fieldset>
            <SubmitButton pendingText="Saving…" className={`${primaryButton} w-full sm:w-fit`}>
              Ask them to confirm
            </SubmitButton>
          </form>
        </details>
      )}
      <FormStatus answer={said} />
    </section>
  );
}
