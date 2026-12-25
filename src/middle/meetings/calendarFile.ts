import { startOf } from "./hours";

const HOUR_MS = 60 * 60 * 1000;

// "2027-02-21T21:00:00.000Z" becomes "20270221T210000Z".
const stamp = (moment: Date) => moment.toISOString().replace(/[-:]|\.\d{3}/g, "");
// These characters mean something in a calendar file.
const escaped = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/[\r\n]+/g, " ");

// The file that Google Calendar, Apple Calendar and Outlook all open.
export function calendarFile(meeting: { id: string; topic: string; picked: string }, projectName: string, now: Date): string {
  const start = startOf(meeting.picked);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GroupSplit//Meetings//EN",
    "BEGIN:VEVENT",
    `UID:${meeting.id}@groupsplit`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(new Date(start.getTime() + HOUR_MS))}`,
    `SUMMARY:${escaped(`${meeting.topic} (${projectName})`)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
