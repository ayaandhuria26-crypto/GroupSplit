import { schoolDay } from "@/middle/projects/schoolDay";
import { daysUntil } from "@/frontend/shared/dueCountdown";
import { formatMoment } from "../moment";

// Due dates are plain calendar dates, so they are read and written in UTC.
const dateFormat = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: "UTC" });

// "Turned in on Friday, January 15, 2027 at 3:02 PM. That's 2 days before the
// due date the group set, January 17."
export function turnedInText(turnedInAt: string, dueDate: string | null): string {
  const turnedIn = `Turned in on ${formatMoment(turnedInAt)}.`;
  if (!dueDate) return turnedIn;

  const daysEarly = daysUntil(dueDate, schoolDay(new Date(turnedInAt)));
  if (daysEarly === 0) return `${turnedIn} That’s the due date the group set.`;

  const days = Math.abs(daysEarly);
  const distance = `${days} ${days === 1 ? "day" : "days"} ${daysEarly > 0 ? "before" : "after"}`;
  return `${turnedIn} That’s ${distance} the due date the group set, ${dateFormat.format(new Date(dueDate))}.`;
}
