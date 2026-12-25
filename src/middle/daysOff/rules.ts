import { addDays, daysFrom } from "@/middle/projects/addDays";
import { isValidIsoDate } from "@/middle/projects/validation";

export const REASON_MAX = 200;
const MOST_DAYS = 14;

export const BAD_DAYS = "Choose the day you’re away. If it’s more than one, the last day comes after the first.";
export const TOO_MANY_DAYS = `Add up to ${MOST_DAYS} days at a time.`;
export const LONG_REASON = `Keep the reason under ${REASON_MAX} characters.`;
export const ON_THE_LIST = "Those days are on your list already.";

// Every day from the first to the last, or what is wrong with them. Without a
// last day it's one day.
export function daysAway(first: string, last: string): string[] | string {
  const end = last || first;
  if (!isValidIsoDate(first) || !isValidIsoDate(end) || end < first) return BAD_DAYS;
  const count = daysFrom(first, end) + 1;
  if (count > MOST_DAYS) return TOO_MANY_DAYS;
  return Array.from({ length: count }, (_, index) => addDays(first, index));
}
