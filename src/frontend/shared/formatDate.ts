// Due dates are stored as plain calendar dates ("2027-02-21"). Formatting them
// in UTC keeps the day from shifting by one in time zones behind UTC.
const formatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDueDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return formatter.format(new Date(Date.UTC(year, month - 1, day)));
}
