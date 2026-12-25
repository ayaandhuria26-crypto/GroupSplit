const formatter = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

// "2027-02-21" as "Sun, Feb 21", for days that are close.
export function formatWeekday(isoDate: string): string {
  return formatter.format(new Date(`${isoDate}T00:00:00Z`));
}
