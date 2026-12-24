import { datesBetween } from "@/middle/projects/schoolDay";
import type { PersonDetails } from "@/middle/report/types";
import { counted } from "./sentences";

type Days = PersonDetails["days"];

// One column for every day of the project. Null is a day without any edits,
// which isn't the same as 0 words: changing how a file looks is an edit too.
export function dayColumns(days: Days, firstDay: string, lastDay: string): { day: string; words: number | null }[] {
  const wordsOf = new Map(days.map(({ day, words }) => [day, words]));
  return datesBetween(firstDay, lastDay).map((day) => ({ day, words: wordsOf.get(day) ?? null }));
}

const dayFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

// "Jan 5"
export function dayText(day: string): string {
  return dayFormat.format(new Date(`${day}T00:00:00Z`));
}

export function daysText(days: Days): string {
  if (days.length === 0) return "You haven’t changed anything in the linked files.";
  const most = days.reduce((busiest, day) => (day.words > busiest.words ? day : busiest));
  const busiest = `${dayText(most.day)}: ${counted(most.words, "word")}`;
  if (days.length === 1) return `You worked in the linked files on ${busiest}.`;
  return `You worked in the linked files on ${days.length} days. The most was on ${busiest}.`;
}
