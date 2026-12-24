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
