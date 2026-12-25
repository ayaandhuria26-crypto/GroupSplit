// While the Google project is in Testing mode, every connection stops working
// 7 days after it was made (SPEC section 4). Remind people two days before.
// Once the app is published there, connections don't run out.
const CONNECTION_LIFETIME_DAYS = 7;
const REMIND_WITHIN_DAYS = 2;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type ConnectionHealth = "ok" | "expiring" | "expired";

export function connectionsRunOut(): boolean {
  return process.env.GOOGLE_PUBLISHED?.trim().toLowerCase() !== "yes";
}

// Google counts 7 times 24 hours. In a week when the clocks change, that lands
// an hour earlier or later on the clock, and near midnight on another day.
function connectionEnd(connectedAt: Date): Date {
  return new Date(connectedAt.getTime() + CONNECTION_LIFETIME_DAYS * MS_PER_DAY);
}

export function connectionHealth(connectedAt: Date, now: Date = new Date()): ConnectionHealth {
  if (!connectionsRunOut()) return "ok";
  const remainingMs = connectionEnd(connectedAt).getTime() - now.getTime();
  if (remainingMs <= 0) return "expired";
  return remainingMs <= REMIND_WITHIN_DAYS * MS_PER_DAY ? "expiring" : "ok";
}

// Fits after "Works until": "Wednesday, Dec 30", or with the time once the day
// alone isn't enough: "today at 3:15 PM".
export function connectionEndInWords(connectedAt: Date, now: Date = new Date()): string {
  const end = connectionEnd(connectedAt);
  const daysAway = calendarDay(end) - calendarDay(now);
  if (daysAway === 0) return `today at ${timeFormat.format(end)}`;
  if (daysAway === 1) return `tomorrow at ${timeFormat.format(end)}`;
  return dayFormat.format(end);
}

const timeZone = "America/New_York";
const dayFormat = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "long", month: "short", day: "numeric" });
const timeFormat = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" });
const numericFormat = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric" });

// Numbers the days on the wall calendar, so "tomorrow" is right even on the
// 23- and 25-hour days when the clocks change.
function calendarDay(moment: Date): number {
  const [month, day, year] = numericFormat.format(moment).split("/").map(Number);
  return Date.UTC(year, month - 1, day) / MS_PER_DAY;
}
