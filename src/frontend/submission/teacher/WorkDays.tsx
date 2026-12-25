import type { Timeline, TimelineDay, TimelineRow } from "@/middle/submission/timeline";
import { Avatar } from "@/frontend/shared/Avatar";
import { personClass } from "@/frontend/shared/people";
import { sectionHeading } from "@/frontend/shared/styles";
import { datedDays, dayText, dayWithWeekday, rowText, shortDay, summaryText } from "./dayTexts";

// On wide screens the names stand left of the columns.
const NAME_AND_DAYS = "grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-[14rem_minmax(0,1fr)]";

// When the group worked, one column for each day. The teacher sees a row for
// each person, everybody else one for the whole group.
export function WorkDays({ timeline }: { timeline: Timeline }) {
  const { days, rows } = timeline;
  // All rows share one scale, so their columns can be compared.
  const most = Math.max(...rows.flatMap(({ words }) => words.map((amount) => amount ?? 0)), 0);
  const isPersonal = rows.some(({ person }) => person !== null);
  const hasUntracked = days.some(({ tracked }) => !tracked);

  return (
    <section aria-labelledby="days-heading">
      <h2 id="days-heading" className={sectionHeading}>
        When the group worked
      </h2>
      <p className="mt-2">
        {summaryText(timeline)}
        {most > 0 && ` Each column is a day. The highest one is ${most.toLocaleString("en-US")} words.`}
      </p>
      {rows.length === 0 && timeline.daysWorked > 0 && (
        <p className="mt-2 text-muted">
          Which days those were is left out here, because so few people wrote something that it would show when each of
          them worked.
        </p>
      )}

      {most > 0 && (
        <figure className="mt-6">
          <div className="break-inside-avoid">
            <ul className="grid gap-5">
              {rows.map((row) => (
                <li key={row.person?.index ?? "group"} className={isPersonal ? `items-end ${NAME_AND_DAYS}` : undefined}>
                  {row.person && <Name person={row.person} text={rowText(row)} />}
                  <Columns row={row} days={days} most={most} />
                </li>
              ))}
            </ul>
            <div className={isPersonal ? NAME_AND_DAYS : undefined}>
              {isPersonal && <span className="hidden sm:block" />}
              <Dates days={days} />
            </div>
          </div>
          {hasUntracked && (
            <figcaption className="mt-4 flex items-start gap-2 text-sm text-muted">
              <span className={`mt-0.5 h-4 w-4 shrink-0 ${UNTRACKED}`} />
              On these days nobody could look at one of the files for a while. Words typed then are missing, or they count
              on the day it worked again.
            </figcaption>
          )}
          <Numbers timeline={timeline} />
        </figure>
      )}
      <p className="mt-4 max-w-2xl text-sm text-muted">
        This only shows typing in the linked files. Talking, planning and work on paper don&rsquo;t leave a trace there.
      </p>
    </section>
  );
}

function Name({ person: { name, index }, text }: { person: NonNullable<TimelineRow["person"]>; text: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={name} color={personClass(index)} />
      <p className="min-w-0">
        <span className="block font-semibold break-words">{name}</span>
        <span className="block text-sm text-muted">{text}</span>
      </p>
    </div>
  );
}

const UNTRACKED = "bg-foreground/10";

function Columns({ row: { person, words }, days, most }: { row: TimelineRow; days: TimelineDay[]; most: number }) {
  const color = person ? `bg-(--person) ${personClass(person.index)}` : "bg-foreground";
  return (
    // Everything in it is also in the table below.
    <div aria-hidden="true" className="flex h-16 border-b border-foreground/40">
      {words.map((amount, i) => (
        <span
          key={days[i].day}
          title={dayText(days[i], amount)}
          className={`flex min-w-0 flex-1 items-end ${days.length > 60 ? "" : "border-r-2 border-background"} ${
            days[i].tracked ? "" : UNTRACKED
          }`}
        >
          {amount !== null && (
            <span style={{ height: `${(amount / most) * 100}%` }} className={`min-h-0.75 w-full max-w-6 rounded-t-[3px] forced-color-adjust-none ${color}`} />
          )}
        </span>
      ))}
    </div>
  );
}

function Dates({ days }: { days: TimelineDay[] }) {
  return (
    <div
      aria-hidden="true"
      style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
      className="mt-1 grid text-xs whitespace-nowrap text-muted"
    >
      {datedDays(days.length).map((place) => (
        <span key={place} style={{ gridColumnStart: place + 1 }}>
          {shortDay(days[place].day)}
        </span>
      ))}
    </div>
  );
}

// The same as the columns, for whoever wants the exact numbers or can't see them.
function Numbers({ timeline: { days, rows } }: { timeline: Timeline }) {
  const shown = days.map((day, i) => ({ ...day, words: rows.map((row) => row.words[i]) }));
  const busy = shown.filter(({ tracked, words }) => !tracked || words.some((amount) => amount !== null));

  return (
    <details className="mt-3">
      <summary className="w-fit py-2.5 font-semibold print:hidden">Show the numbers</summary>
      <div tabIndex={0} role="region" aria-label="Words on each day" className="overflow-x-auto print:overflow-visible">
        <table className="mt-1 w-full max-w-3xl text-left text-sm tabular-nums">
          <caption className="pb-2 text-left text-muted">
            Words typed or changed. Days without any edits are left out.
          </caption>
          <thead>
            <tr className="border-b-2 border-foreground align-bottom">
              <th scope="col" className="py-2 pr-4 font-bold">
                Day
              </th>
              {rows.map(({ person }) => (
                <th key={person?.index ?? "group"} scope="col" className="py-2 pl-4 text-right font-bold print:wrap-anywhere">
                  {person?.shortName ?? "Words"}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border border-b border-border">
            {busy.map(({ day, tracked, words }) => (
              <tr key={day}>
                <th scope="row" className="py-2 pr-4 font-medium whitespace-nowrap">
                  {dayWithWeekday(day)}
                  {!tracked && <span className="block text-muted">Not tracked for a while</span>}
                </th>
                {words.map((amount, i) => (
                  <td key={rows[i].person?.index ?? "group"} className="py-2 pl-4 text-right">
                    {amount?.toLocaleString("en-US")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
