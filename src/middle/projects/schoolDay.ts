const formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// The calendar date ("2027-02-21") at a given moment in Virginia, where the
// pilot groups go to school. The server itself runs in UTC.
export function schoolDay(moment: Date): string {
  const [month, day, year] = formatter.format(moment).split("/");
  return `${year}-${month}-${day}`;
}

// The moment a date is over in Virginia. Midnight there is 4:00 or 5:00 UTC,
// depending on the time of year.
export function endOfSchoolDay(day: string): Date {
  const midnight = new Date(`${day}T04:00:00Z`);
  midnight.setUTCDate(midnight.getUTCDate() + 1);
  if (schoolDay(midnight) === day) midnight.setUTCHours(5);
  return midnight;
}

// Every date from the first to the last, both included.
export function datesBetween(first: string, last: string): string[] {
  const dates: string[] = [];
  const day = new Date(`${first}T00:00:00Z`);
  while (day.toISOString().slice(0, 10) <= last) {
    dates.push(day.toISOString().slice(0, 10));
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return dates;
}
