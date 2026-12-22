// Turns a due date into short wording like "Due in 5 days" or "2 days overdue".
// Both dates are plain calendar dates ("2027-02-21"), compared as whole UTC
// days so the count never depends on the time of day.

export type DueTone = "overdue" | "today" | "soon" | "later";

export type DueCountdown = { text: string; tone: DueTone };

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const SOON_DAYS = 3;

// The server runs in UTC, where the date changes at 7 or 8 pm Eastern. All
// pilot users are in Virginia, so "today" is the date there.
const APP_TIME_ZONE = "America/New_York";

export function todayIsoDate(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value;

  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function daysUntil(dueDate: string, today: string): number {
  return Math.round((toUtcDay(dueDate) - toUtcDay(today)) / MS_PER_DAY);
}

export function dueCountdown(dueDate: string, today: string = todayIsoDate()): DueCountdown {
  const days = daysUntil(dueDate, today);

  if (days < 0) {
    const late = -days;
    return { text: late === 1 ? "1 day overdue" : `${late} days overdue`, tone: "overdue" };
  }
  if (days === 0) return { text: "Due today", tone: "today" };
  if (days === 1) return { text: "Due tomorrow", tone: "soon" };
  return { text: `Due in ${days} days`, tone: days <= SOON_DAYS ? "soon" : "later" };
}

function toUtcDay(isoDate: string): number {
  const [year, month, day] = isoDate.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}
