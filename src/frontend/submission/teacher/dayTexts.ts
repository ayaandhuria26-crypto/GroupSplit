import type { Timeline, TimelineDay, TimelineRow } from "@/middle/submission/timeline";

// The words around the chart of days, and the dates written under it.

const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

// "Jan 5"
export function shortDay(day: string): string {
  return shortDate.format(new Date(day));
}

// "Tue, Jan 5"
export function dayWithWeekday(day: string): string {
  return weekday.format(new Date(day));
}

function count(amount: number, noun: string): string {
  return `${amount.toLocaleString("en-US")} ${noun}${amount === 1 ? "" : "s"}`;
}

export function summaryText({ days, daysWorked }: Timeline): string {
  const [first, last] = [shortDay(days[0].day), shortDay(days[days.length - 1].day)];
  const when = days.length === 1 ? `on ${first}, the only day of this project` : `from ${first} to ${last}`;
  if (daysWorked === 0) return `Nobody typed in the linked files ${when}.`;
  if (days.length === 1) return `All the work was ${when}.`;
  return `There was work on ${daysWorked} of ${days.length} days, ${when}.`;
}

// "5 days, 812 words"
export function rowText({ daysWorked, words }: TimelineRow): string {
  if (daysWorked === 0) return "No edits";
  return `${count(daysWorked, "day")}, ${count(words.reduce<number>((sum, amount) => sum + (amount ?? 0), 0), "word")}`;
}

export function dayText({ day, tracked }: TimelineDay, words: number | null): string {
  if (words === null) return `${dayWithWeekday(day)}: ${tracked ? "no edits" : "not tracked"}`;
  return `${dayWithWeekday(day)}: ${words === 0 ? "edits without new words" : count(words, "word")}`;
}

// Every day gets a date when there are only a few, and otherwise every third,
// every week and so on, so that the dates fit next to each other on a phone.
const STEPS = [1, 2, 3, 7, 14, 28, 56, 112];
const MOST_DATES = 5;

// The places of the days that get their date written under them.
export function datedDays(days: number): number[] {
  const step = STEPS.find((length) => days / length <= MOST_DATES) ?? Math.ceil(days / MOST_DATES);
  const places: number[] = [];
  for (let place = 0; place < days; place += step) places.push(place);
  // Too close to the end, a date would stick out of the page.
  return places.filter((place) => place === 0 || days - place >= step / 2);
}
