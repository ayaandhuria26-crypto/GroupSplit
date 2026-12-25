"use client";

import { useActionState } from "react";
import { askToMeetAction } from "@/middle/meetings/actions";
import { hourText } from "@/middle/meetings/hours";
import { DAY_CHOICES, TOPIC_MAX } from "@/middle/meetings/question";
import { FormStatus } from "@/frontend/shared/FormStatus";
import { fieldLabel, primaryButton, textInput } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";

const FIRST_HOURS = Array.from({ length: 16 }, (_, index) => 7 + index);

export function AskToMeet({ projectId, tomorrow, isAnother }: { projectId: string; tomorrow: string; isAnother: boolean }) {
  const [answer, ask] = useActionState(askToMeetAction, null);

  return (
    <section aria-labelledby="ask-to-meet-heading" className="max-w-2xl">
      <h2 id="ask-to-meet-heading" className="display text-3xl sm:text-4xl">
        {isAnother ? "Meet again" : "Find a time to meet"}
      </h2>
      <p className="mt-2 text-lg text-muted">
        Choose the days and hours to ask about. Then everyone marks when they&rsquo;re free, and you see what works.
      </p>

      <form action={ask} noValidate className="mt-6 grid grid-cols-1 gap-5">
        <input type="hidden" name="projectId" value={projectId} />
        <div>
          <label htmlFor="meet-topic" className={fieldLabel}>
            What&rsquo;s it about?
          </label>
          <input
            id="meet-topic"
            name="topic"
            required
            maxLength={TOPIC_MAX}
            defaultValue="Work on the project"
            className={`mt-2 ${textInput}`}
          />
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="meet-first-day" className={fieldLabel}>
              First day
            </label>
            <input id="meet-first-day" type="date" name="firstDay" required defaultValue={tomorrow} className={`mt-2 ${textInput}`} />
          </div>
          <Choice id="meet-days" name="days" label="How many days" value={5} options={DAY_CHOICES.map((days) => [days, `${days} days`])} />
          <Choice
            id="meet-first-hour"
            name="firstHour"
            label="From"
            value={15}
            options={FIRST_HOURS.map((hour) => [hour, hourText(hour)])}
          />
          <Choice
            id="meet-last-hour"
            name="lastHour"
            label="Until"
            value={21}
            options={FIRST_HOURS.map((hour) => [hour + 1, hourText(hour + 1)])}
          />
        </div>
        <div>
          <SubmitButton pendingText="Asking…" className={`${primaryButton} w-full sm:w-fit`}>
            Ask the group
          </SubmitButton>
          <FormStatus answer={answer} />
        </div>
      </form>
    </section>
  );
}

function Choice({
  id,
  name,
  label,
  value,
  options,
}: {
  id: string;
  name: string;
  label: string;
  value: number;
  options: [number, string][];
}) {
  return (
    <div>
      <label htmlFor={id} className={fieldLabel}>
        {label}
      </label>
      <select id={id} name={name} defaultValue={value} className={`mt-2 ${textInput}`}>
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}
