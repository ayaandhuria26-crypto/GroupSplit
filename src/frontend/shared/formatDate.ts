// Due dates are stored as plain calendar dates ("2027-02-21"). Formatting them
// in UTC keeps the day from shifting by one in time zones behind UTC.
const formatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

// Moments in time (when a file was linked, when Drive was connected) are shown
// in school time, wherever the server runs.
const dayFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "America/New_York" });

export function formatDay(moment: Date): string {
  return dayFormatter.format(moment);
}

export function formatDueDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return formatter.format(new Date(Date.UTC(year, month - 1, day)));
}
