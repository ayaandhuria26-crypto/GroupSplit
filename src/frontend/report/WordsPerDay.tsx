import type { PersonDetails } from "@/middle/report/types";
import { counted } from "./sentences";
import { dayColumns, dayText, daysText } from "./days";

// On which days somebody typed or changed words. Only for the person themself:
// the teacher's page has everyone's days next to each other.
export function WordsPerDay({ days, firstDay, lastDay }: { days: PersonDetails["days"]; firstDay: string; lastDay: string }) {
  const most = Math.max(...days.map(({ words }) => words), 1);

  return (
    <section aria-labelledby="days-heading">
      <h3 id="days-heading" className="text-lg font-bold">
        Your words per day
      </h3>
      <p className="mt-1 text-muted">{daysText(days)}</p>
      {days.length > 0 && (
        <>
          {/* Everything in it is also in the list. */}
          <div aria-hidden="true">
            <div className="mt-5 flex h-28 border-b border-foreground/40">
              {dayColumns(days, firstDay, lastDay).map(({ day, words }) => (
                <span
                  key={day}
                  title={`${dayText(day)}: ${words === null ? "no edits" : counted(words, "word")}`}
                  className="flex min-w-0 flex-1 items-end"
                >
                  {words !== null && (
                    <span
                      style={{ height: `${(words / most) * 100}%` }}
                      className="min-h-0.75 w-[85%] max-w-6 rounded-t-[3px] bg-(--person)"
                    />
                  )}
                </span>
              ))}
            </div>
            <p className="mt-1 flex justify-between text-xs text-muted">
              <span>{dayText(firstDay)}</span>
              {firstDay !== lastDay && <span>{dayText(lastDay)}</span>}
            </p>
          </div>
          <details className="mt-1 text-sm">
            <summary className="w-fit py-2.5 font-semibold print:hidden">Show the numbers</summary>
            <ul>
              {days.map(({ day, words }) => (
                <li key={day}>
                  {dayText(day)}: {words === 0 ? "edits without new words" : counted(words, "word")}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </section>
  );
}
