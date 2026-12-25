import { formatWeekday } from "@/middle/projects/weekday";
import type { Status } from "@/middle/status/view";

// "Stuck: “I can't open the slides”" or "Busy until Thu, Dec 31"
export function statusText({ kind, note, untilDay }: Status): string {
  const text = kind === "stuck" ? "Stuck" : `Busy until ${untilDay && formatWeekday(untilDay)}`;
  return note ? `${text}: “${note}”` : text;
}
