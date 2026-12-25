"use client";

import { startTransition, useActionState, useState } from "react";
import { saveFreeHoursAction } from "@/middle/meetings/actions";
import { daysOf, formatHour, hourOn, hoursOf, hourText } from "@/middle/meetings/hours";
import type { MeetPageData } from "@/middle/meetings/load";
import { formatWeekday } from "@/middle/projects/weekday";
import { listOf, shortNames } from "@/middle/tasks/names";
import type { JoinedMember } from "@/middle/tasks/types";
import { FormStatus } from "@/frontend/shared/FormStatus";
import { CheckIcon } from "@/frontend/shared/icons";
import { personClass } from "@/frontend/shared/people";
import { primaryButton } from "@/frontend/shared/styles";

// One column for each day and one row for each hour. Every hour is a real
// checkbox, so it works with a keyboard and a screen reader too.
export function FreeHours({
  projectId,
  meeting,
  members,
  viewerId,
}: {
  projectId: string;
  meeting: NonNullable<MeetPageData["open"]>;
  members: JoinedMember[];
  viewerId: string;
}) {
  const [answer, save, isSaving] = useActionState(saveFreeHoursAction, null);
  const [free, setFree] = useState(() => new Set(meeting.answers.find(({ userId }) => userId === viewerId)?.free));

  const days = daysOf(meeting);
  const hours = hoursOf(meeting);
  const possible = new Set(meeting.hours);
  const names = shortNames(members, viewerId);
  const othersAt = (slot: string) =>
    members.flatMap(({ userId }, index) => {
      const isFree = userId !== viewerId && meeting.answers.some((one) => one.userId === userId && one.free.includes(slot));
      return isFree ? [{ userId, index, name: names.find((person) => person.userId === userId)?.name ?? "" }] : [];
    });

  const change = (slots: string[], isFree: boolean) => {
    const next = new Set(free);
    for (const slot of slots) {
      if (isFree) next.add(slot);
      else next.delete(slot);
    }
    setFree(next);
  };

  return (
    <form
      action={save}
      // Without this, React empties the form after saving, and the ticks with it.
      onSubmit={(event) => {
        event.preventDefault();
        const typed = new FormData(event.currentTarget);
        startTransition(() => save(typed));
      }}
    >
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="meetingId" value={meeting.id} />

      <table className="w-full table-fixed border-separate border-spacing-1">
        <caption className="sr-only">The hours you can choose from. Tick the ones when you&rsquo;re free.</caption>
        <colgroup>
          <col className="w-11 sm:w-16" />
        </colgroup>
        <thead>
          <tr>
            <td />
            {days.map((day) => {
              const slots = hours.map((hour) => hourOn(day, hour)).filter((slot) => possible.has(slot));
              const isAll = slots.length > 0 && slots.every((slot) => free.has(slot));
              const [weekday, date] = formatWeekday(day).split(", ");
              return (
                <th key={day} scope="col" className="p-0">
                  {/* Pressing the day marks all of it. */}
                  <button
                    type="button"
                    disabled={slots.length === 0}
                    aria-pressed={isAll}
                    aria-label={`${formatWeekday(day)}, all hours`}
                    onClick={() => change(slots, !isAll)}
                    className="min-h-12 w-full cursor-pointer rounded-md py-1 text-center leading-tight hover:bg-surface disabled:cursor-default disabled:opacity-50"
                  >
                    <span className="block text-sm font-bold">{weekday}</span>
                    <span className="block text-xs font-normal text-muted">
                      <span className="max-sm:hidden">{date.split(" ")[0]} </span>
                      {date.split(" ")[1]}
                    </span>
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {hours.map((hour) => (
            <tr key={hour}>
              <th scope="row" className="pr-1 text-right align-top text-xs font-medium whitespace-nowrap text-muted sm:text-sm">
                {hourText(hour)}
              </th>
              {days.map((day) => {
                const slot = hourOn(day, hour);
                const others = othersAt(slot);
                if (!possible.has(slot)) return <td key={slot} aria-label="Over" className="h-11 rounded-md bg-surface opacity-40" />;
                return (
                  <td key={slot} className="p-0">
                    <label className="relative flex h-11 cursor-pointer flex-col justify-end overflow-hidden rounded-md bg-surface hover:bg-border has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
                      <input
                        type="checkbox"
                        name="free"
                        value={slot}
                        checked={free.has(slot)}
                        onChange={(event) => change([slot], event.target.checked)}
                        className="peer sr-only"
                      />
                      <span className="sr-only">
                        {formatHour(slot)}
                        {others.length > 0 && `. Free: ${listOf(others.map(({ name }) => name), others.length)}`}
                      </span>
                      <CheckIcon className="mx-auto h-5 w-5 opacity-0 peer-checked:opacity-100" />
                      {/* A stripe in the colour of everyone else who is free. */}
                      <span aria-hidden="true" className="mt-1 flex h-2 w-full gap-px">
                        {others.map(({ userId, index }) => (
                          <span key={userId} className={`h-full flex-1 bg-(--person) ${personClass(index)}`} />
                        ))}
                      </span>
                    </label>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-sm text-muted">
        A stripe means that a teammate is free, in their color. Press a day to mark all of it.
      </p>

      <button type="submit" disabled={isSaving} className={`${primaryButton} mt-5 w-full sm:w-fit`}>
        {isSaving ? "Saving…" : free.size === 0 ? "None of these work for me" : "Save my hours"}
      </button>
      <FormStatus answer={answer} />
    </form>
  );
}
