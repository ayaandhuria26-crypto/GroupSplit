import { addDays, daysFrom } from "@/middle/projects/addDays";

// When a group is asked to check in. No I/O, so it can be unit tested directly.

const SHORT_PROJECT = 14;
const WITHOUT_DUE_DATE = 7;

// The days a check-in opens: two for a short project and three for a longer one,
// spread evenly. Without a due date it's once a week.
export function checkInDays(firstDay: string, dueDate: string | null, today: string): string[] {
  if (dueDate === null) {
    const weeks = Math.floor(daysFrom(firstDay, today) / WITHOUT_DUE_DATE);
    return Array.from({ length: Math.max(weeks, 0) }, (_, index) => addDays(firstDay, (index + 1) * WITHOUT_DUE_DATE));
  }

  const length = daysFrom(firstDay, dueDate);
  if (length < 3) return [];
  const count = length < SHORT_PROJECT ? 2 : 3;
  return Array.from({ length: count }, (_, index) => addDays(firstDay, Math.round((length * (index + 1)) / (count + 1))));
}

// Open from its day on, until this person has answered.
export function isCheckInOpen(days: readonly string[], ownDays: readonly string[], today: string): boolean {
  const current = days.findLast((day) => day <= today);
  return current !== undefined && !ownDays.some((day) => day >= current);
}
