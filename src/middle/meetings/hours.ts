import type { Meeting, MeetingQuestion } from "@/backend/meetings/queries";
import { addDays } from "@/middle/projects/addDays";
import { endOfSchoolDay } from "@/middle/projects/schoolDay";
import { formatWeekday } from "@/middle/projects/weekday";

// An hour is written as "2027-02-21T16": the hour from 4 to 5 PM in school time.
// Sorting these as text also sorts them by time. No I/O, so it can be unit
// tested directly.

export const hourOn = (day: string, hour: number) => `${day}T${String(hour).padStart(2, "0")}`;
export const dayOf = (slot: string) => slot.slice(0, 10);
export const hourOf = (slot: string) => Number(slot.slice(11));

export function daysOf({ firstDay, days }: Pick<MeetingQuestion, "firstDay" | "days">): string[] {
  return Array.from({ length: days }, (_, index) => addDays(firstDay, index));
}

export function hoursOf({ firstHour, lastHour }: Pick<MeetingQuestion, "firstHour" | "lastHour">): number[] {
  return Array.from({ length: lastHour - firstHour }, (_, index) => firstHour + index);
}

export function startOf(slot: string): Date {
  return new Date(endOfSchoolDay(dayOf(slot)).getTime() - (24 - hourOf(slot)) * 60 * 60 * 1000);
}

// Every hour somebody can still say yes to.
export function openHours(question: MeetingQuestion, now: Date): string[] {
  return daysOf(question)
    .flatMap((day) => hoursOf(question).map((hour) => hourOn(day, hour)))
    .filter((slot) => startOf(slot) > now);
}

export type BestHour = { slot: string; free: string[] };

// The hours that suit the most people, the earliest first when it's a tie. An
// hour that only suits one person is no meeting.
export function bestHours(meeting: Meeting, memberIds: readonly string[], now: Date, limit = 3): BestHour[] {
  const answers = meeting.answers.filter(({ userId }) => memberIds.includes(userId));
  return openHours(meeting, now)
    .map((slot) => ({ slot, free: answers.filter(({ free }) => free.includes(slot)).map(({ userId }) => userId) }))
    .filter(({ free }) => free.length > 1)
    .sort((a, b) => b.free.length - a.free.length)
    .slice(0, limit);
}

export function hourText(hour: number): string {
  return `${hour % 12 || 12} ${hour % 24 < 12 ? "AM" : "PM"}`;
}

// "4 to 5 PM", "11 AM to 12 PM"
export function hourSpan(slot: string): string {
  const [from, to] = [hourText(hourOf(slot)), hourText(hourOf(slot) + 1)];
  return from.slice(-2) === to.slice(-2) ? `${from.slice(0, -3)} to ${to}` : `${from} to ${to}`;
}

// "Sun, Feb 21, 4 to 5 PM"
export function formatHour(slot: string): string {
  return `${formatWeekday(dayOf(slot))}, ${hourSpan(slot)}`;
}
