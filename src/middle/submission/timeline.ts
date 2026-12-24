import { datesBetween, schoolDay } from "@/middle/projects/schoolDay";
import type { ReportPerson, StoredReport } from "@/middle/report/types";

// When the group worked: the words typed or changed on every date from the
// first to the last day of the project.
//
// What one person did on which day is private (SPEC sections 8 and 10), so only
// the teacher gets a row for each person. The link gets the group as a whole.

// With two writers, each of them could take away their own words and be left
// with the other person's days.
const FEWEST_WRITERS = 3;

export type TimelineDay = {
  day: string;
  // False when a file couldn't be looked at for a part of this day. Then no
  // words doesn't mean that nobody worked.
  tracked: boolean;
};

export type TimelineRow = {
  // Null for the group as a whole.
  person: Pick<ReportPerson, "name" | "shortName" | "index"> | null;
  // One for every day in the timeline. Null is a day without any edit. An edit
  // that added no words, like making a title bold, is 0.
  words: (number | null)[];
  daysWorked: number;
};

export type Timeline = {
  days: TimelineDay[];
  // On how many of those days somebody in the group worked.
  daysWorked: number;
  // Empty when a row for the group would show what one person did.
  rows: TimelineRow[];
};

export function buildTimeline(report: StoredReport, people: ReportPerson[], viewer: "teacher" | "link"): Timeline {
  const dates = datesBetween(report.firstDay, report.lastDay);
  const rowOf = (ids: string[], person: TimelineRow["person"]): TimelineRow => {
    const words = dates.map((date) => wordsOn(report, ids, date));
    return { person, words, daysWorked: words.filter((amount) => amount !== null).length };
  };

  const group = rowOf(report.members, null);
  const rowsForLink = countWriters(report) >= FEWEST_WRITERS ? [group] : [];
  const rowsForTeacher = people.map(({ id, name, shortName, index }) => rowOf([id], { name, shortName, index }));

  return {
    days: markGaps(dates, report),
    daysWorked: group.daysWorked,
    rows: viewer === "teacher" ? rowsForTeacher : rowsForLink,
  };
}

function wordsOn({ days }: StoredReport, ids: string[], date: string): number | null {
  const amounts = ids.flatMap((id) => days[id]?.[date] ?? []);
  if (amounts.length === 0) return null;
  return Math.round(amounts.reduce((sum, words) => sum + words, 0));
}

function countWriters({ members, days }: StoredReport): number {
  return members.filter((id) => Object.values(days[id] ?? {}).some((words) => words > 0)).length;
}

function markGaps(dates: string[], { files, madeAt }: StoredReport): TimelineDay[] {
  const gaps = files.flatMap((file) =>
    // A gap that isn't over yet has no end.
    file.gaps.map(({ from, to }) => ({ first: schoolDay(new Date(from)), last: schoolDay(new Date(to ?? madeAt)) })),
  );
  return dates.map((day) => ({ day, tracked: !gaps.some(({ first, last }) => first <= day && day <= last) }));
}
