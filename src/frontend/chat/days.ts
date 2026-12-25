// Which day a message belongs to, in the reader's own time zone.

// Shorter than this between two messages of one person, and the second one
// doesn't need their name and picture again.
const SAME_TURN_MS = 5 * 60_000;

// "2026-12-24"
export function dayIn(timeZone: string, moment: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(moment);
}

export function byDay<M extends { sentAt: string }>(messages: readonly M[], timeZone: string): { day: string; messages: M[] }[] {
  const days: { day: string; messages: M[] }[] = [];
  for (const message of messages) {
    const day = dayIn(timeZone, new Date(message.sentAt));
    if (days.at(-1)?.day !== day) days.push({ day, messages: [] });
    days.at(-1)!.messages.push(message);
  }
  return days;
}

// "Today", "Yesterday", "Tuesday, Dec 22", or "Dec 22, 2025" when it was another year.
export function dayLabel(day: string, today: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  const daysAgo = (Date.parse(`${today}T00:00:00Z`) - date.getTime()) / 86_400_000;
  if (daysAgo === 0) return "Today";
  if (daysAgo === 1) return "Yesterday";
  const isThisYear = day.slice(0, 4) === today.slice(0, 4);
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    ...(isThisYear ? { weekday: "long" } : { year: "numeric" }),
  }).format(date);
}

type Written = { name: string; index: number; sentAt: string };

export function isSameTurn(message: Written, before: Written | undefined): boolean {
  return (
    before !== undefined &&
    before.name === message.name &&
    before.index === message.index &&
    Date.parse(message.sentAt) - Date.parse(before.sentAt) < SAME_TURN_MS
  );
}
