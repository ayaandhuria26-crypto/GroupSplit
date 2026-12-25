"use client";

import { useActionState } from "react";
import { pickHourAction } from "@/middle/meetings/actions";
import { formatHour } from "@/middle/meetings/hours";
import type { MeetPageData } from "@/middle/meetings/load";
import { listOf, shortNames } from "@/middle/tasks/names";
import type { JoinedMember } from "@/middle/tasks/types";
import { Avatar } from "@/frontend/shared/Avatar";
import { FormStatus } from "@/frontend/shared/FormStatus";
import { personClass } from "@/frontend/shared/people";
import { sectionHeading, smallButton } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";

export function BestHours({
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
  const [answer, pick] = useActionState(pickHourAction, null);
  const names = shortNames(members, viewerId);
  const without = (userIds: string[]) => names.filter(({ userId }) => !userIds.includes(userId)).map(({ name }) => name);
  const waiting = without(meeting.answers.map(({ userId }) => userId));

  return (
    <section aria-labelledby="best-heading">
      <h2 id="best-heading" className={sectionHeading}>
        What works best
      </h2>
      <p className="mt-2 text-muted">
        {waiting.length === 0 ? "Everyone has answered." : `Still waiting for ${listOf(waiting, waiting.length)}.`}
      </p>
      {meeting.best.length === 0 ? (
        <p className="mt-4">There&rsquo;s no hour yet when two of you are free.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {meeting.best.map(({ slot, free }) => (
            <li key={slot} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0">
                <p className="font-semibold">{formatHour(slot)}</p>
                <p className="text-sm text-muted">
                  {free.length === members.length ? "Everyone is free" : `${free.length} of ${members.length} are free`}
                </p>
                <p aria-hidden="true" className="mt-2 flex gap-1">
                  {members.map(
                    ({ userId, name }, index) =>
                      free.includes(userId) && <Avatar key={userId} name={name} color={personClass(index)} size="sm" />,
                  )}
                </p>
              </div>
              <form action={pick}>
                <input type="hidden" name="projectId" value={projectId} />
                <input type="hidden" name="meetingId" value={meeting.id} />
                <input type="hidden" name="hour" value={slot} />
                <SubmitButton pendingText="Saving…" className={smallButton} label={`Pick ${formatHour(slot)}`}>
                  Pick this
                </SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      )}
      <FormStatus answer={answer} />
    </section>
  );
}
