"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { saveRatingsAction, type RatingsState } from "@/middle/report/input/actions";
import type { RatingInput, ReportInput } from "@/middle/report/input/load";
import { canRate, pointsField, pointsLine, splitEvenly } from "@/middle/report/input/ratings";
import { Avatar } from "@/frontend/shared/Avatar";
import { Notice } from "@/frontend/shared/Notice";
import { personClass } from "@/frontend/shared/people";
import { primaryButton, sectionHeading, smallButton, textInput } from "@/frontend/shared/styles";

const INITIAL_STATE: RatingsState = {};

export function RatingForm({ input: { projectId, rating } }: { input: Pick<ReportInput, "projectId" | "rating"> }) {
  if (!rating) return null;

  return (
    <section aria-labelledby="rating-heading" className="print:hidden">
      <h2 id="rating-heading" className={sectionHeading}>
        Rate your teammates
      </h2>
      {canRate(rating.teammates.length + 1) ? (
        <PointsForm projectId={projectId} rating={rating} />
      ) : (
        <p className="mt-2 text-muted">
          This needs at least 3 people. With 2, each of you could only give the other all 100 points.
        </p>
      )}
    </section>
  );
}

function PointsForm({ projectId, rating }: { projectId: string; rating: RatingInput }) {
  const { teammates, points, groupChange, raters } = rating;
  const [state, save, pending] = useActionState(saveRatingsAction, INITIAL_STATE);
  const [typed, setTyped] = useState<Record<string, string>>(
    () => state.typed ?? Object.fromEntries(Object.entries(points).map(([userId, amount]) => [userId, String(amount)])),
  );
  const button = useRef<HTMLButtonElement>(null);

  const values = teammates.map(({ userId }) => typed[userId] ?? "");
  const line = pointsLine(values);
  const isSaved = !groupChange && teammates.every(({ userId }, i) => values[i] !== "" && Number(values[i]) === points[userId]);
  // An answer is about the points that were sent. Typing makes it old.
  const error = teammates.every(({ userId }, i) => state.typed?.[userId] === values[i]) ? state.error : undefined;

  useEffect(() => {
    if (state.error) {
      const box = state.wrong?.[0] ?? teammates[0].userId;
      document.getElementById(pointsField(box))?.focus();
    } else if (state.typed && document.activeElement === document.body) {
      // The button was switched off while it was sending and lost the focus.
      button.current?.focus();
    }
    // Only when an answer comes in.
  }, [state]);

  function giveEvenly() {
    const even = splitEvenly(teammates.length);
    setTyped(Object.fromEntries(teammates.map(({ userId }, i) => [userId, String(even[i])])));
  }

  return (
    <form action={save} noValidate className="mt-2">
      <input type="hidden" name="projectId" value={projectId} />
      <p>Split 100 points between your teammates. The more someone did, the more points they get.</p>
      {groupChange && (
        <div className="mt-4">
          <Notice tone="info">{groupChange}</Notice>
        </div>
      )}

      <PointsBar teammates={teammates} amounts={values.map(Number)} />

      <ul className="mt-3 grid gap-2">
        {teammates.map(({ userId, name, index }, i) => (
          <li key={userId}>
            <label className="flex min-w-0 items-center gap-3 font-semibold">
              <Avatar name={name} color={personClass(index)} />
              <span className="min-w-0 flex-1 break-words">{name}</span>
              <input
                id={pointsField(userId)}
                name={pointsField(userId)}
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                step={1}
                value={values[i]}
                onChange={(event) => setTyped({ ...typed, [userId]: event.target.value })}
                aria-invalid={error && state.wrong?.includes(userId) ? true : undefined}
                aria-describedby={error ? "rating-error" : undefined}
                className={`${textInput} max-w-24 shrink-0 text-right text-lg font-bold`}
              />
            </label>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <output className={`font-semibold ${line.done ? "text-good" : ""}`}>{line.text}</output>
        <button type="button" onClick={giveEvenly} className={smallButton}>
          Split evenly
        </button>
      </div>

      <p className="mt-6 text-sm">
        Nobody in your group ever sees who gave what. Your teacher sees the total each person got, and a note if some
        points look unusual.
      </p>
      {error && (
        <div className="mt-4">
          <Notice tone="error" id="rating-error">
            {error}
          </Notice>
        </div>
      )}
      <button ref={button} type="submit" disabled={pending} className={`${primaryButton} mt-4`}>
        {pending ? "Saving…" : "Save my points"}
      </button>
      {/* Always on the page, because screen readers only read out changes to something that was already there. */}
      <p role="status" className="text-sm font-medium text-good">
        {isSaved && !pending && <span className="mt-3 block">Saved. You can change it until your group turns the project in.</span>}
      </p>
      {raters !== null && (
        <p className="mt-3 text-sm text-muted">
          {raters} of {teammates.length + 1} people have rated so far.
        </p>
      )}
    </form>
  );
}

// All 100 points as one bar. What nobody has yet is an empty outline.
function PointsBar({ teammates, amounts }: { teammates: RatingInput["teammates"]; amounts: number[] }) {
  const left = 100 - amounts.reduce((sum, amount) => sum + amount, 0);

  return (
    <div aria-hidden="true" className="mt-5 flex h-8 gap-0.5">
      {teammates.map(
        ({ userId, index }, i) =>
          amounts[i] > 0 && (
            <span
              key={userId}
              style={{ flexGrow: amounts[i] }}
              className={`basis-0 rounded bg-(--person) motion-safe:transition-[flex-grow] ${personClass(index)}`}
            />
          ),
      )}
      {left > 0 && <span style={{ flexGrow: left }} className="basis-0 rounded border-2 border-dashed border-input" />}
    </div>
  );
}
