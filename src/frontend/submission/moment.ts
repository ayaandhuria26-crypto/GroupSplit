// Turning in is about being on time, so this has the hour too, in school time.
const momentFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: "America/New_York",
});

// "Friday, January 15, 2027 at 3:02 PM"
export function formatMoment(iso: string): string {
  return momentFormat.format(new Date(iso));
}
