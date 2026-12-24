import { listOf } from "@/middle/tasks/names";

// Everyone shares out 100 points among their teammates, not counting themselves
// (SPEC section 6). The form and the server use the same rules, and the database
// checks them once more in save_my_ratings.

export const TOTAL_POINTS = 100;
const SMALLEST_GROUP = 3;

export const GROUP_CHANGED = "Your group changed after you opened this page. Look at the names again, then save.";
const WHOLE_NUMBERS = "Use whole numbers from 0 to 100.";

export type Points = Record<string, number>;

// With 2 people, each could only give the other all 100 points.
export function canRate(groupSize: number): boolean {
  return groupSize >= SMALLEST_GROUP;
}

const FIELD = "points-";

// The name of one teammate's box in the form.
export function pointsField(userId: string): string {
  return `${FIELD}${userId}`;
}

// What was typed in each box, by teammate.
export function typedPoints(formData: FormData): Record<string, string> {
  const typed: Record<string, string> = {};
  for (const [name, value] of formData) {
    if (name.startsWith(FIELD) && typeof value === "string") typed[name.slice(FIELD.length)] = value.trim();
  }
  return typed;
}

export type RatingCheck =
  | { ok: true; points: Points }
  // wrong lists the teammates whose box has to change.
  | { ok: false; error: string; wrong: string[] };

export function checkRatings(typed: Record<string, string>, teammates: readonly string[]): RatingCheck {
  const isSameGroup = Object.keys(typed).length === teammates.length && teammates.every((id) => Object.hasOwn(typed, id));
  if (!isSameGroup) return { ok: false, error: GROUP_CHANGED, wrong: [] };

  const wrong = teammates.filter((id) => !isPoints(typed[id]));
  if (wrong.length > 0) {
    const onlyEmpty = wrong.every((id) => typed[id] === "");
    return { ok: false, error: onlyEmpty ? "Give everyone a number. It can be 0." : WHOLE_NUMBERS, wrong };
  }

  const points = Object.fromEntries(teammates.map((id) => [id, Number(typed[id])]));
  const sum = total(Object.values(points));
  if (sum === TOTAL_POINTS) return { ok: true, points };

  const fix = sum < TOTAL_POINTS ? `Give out ${TOTAL_POINTS - sum} more.` : `Take ${sum - TOTAL_POINTS} away.`;
  return { ok: false, error: `Your points add up to ${sum}. ${fix}`, wrong: [] };
}

// The line under the boxes while someone is typing.
export function pointsLine(typed: readonly string[]): { text: string; done: boolean } {
  const filled = typed.filter((value) => value !== "");
  if (filled.length === 0) return { text: `${TOTAL_POINTS} points to give`, done: false };
  if (!filled.every(isPoints)) return { text: WHOLE_NUMBERS, done: false };

  const left = TOTAL_POINTS - total(filled.map(Number));
  if (left === 0) return { text: `All ${TOTAL_POINTS} points given`, done: true };
  return { text: left > 0 ? `${pointCount(left)} left to give` : `${pointCount(-left)} too many`, done: false };
}

// Whole numbers that add up to 100: 34, 33 and 33 for three people.
export function splitEvenly(people: number): number[] {
  const each = Math.floor(TOTAL_POINTS / people);
  const leftOver = TOTAL_POINTS % people;
  return Array.from({ length: people }, (_, index) => (index < leftOver ? each + 1 : each));
}

// What changed in the group since someone saved their points, or null.
export function groupChangeNote(saved: Points, teammates: readonly { userId: string; name: string }[]): string | null {
  if (Object.keys(saved).length === 0) return null;

  const joined = teammates.filter(({ userId }) => !Object.hasOwn(saved, userId)).map(({ name }) => name);
  if (joined.length > 0) {
    return `${listOf(joined)} joined after you saved your points, so they don’t count any more. Split them again.`;
  }
  const someoneLeft = Object.keys(saved).length > teammates.length;
  return someoneLeft ? "Someone left after you saved your points, so you can split them again." : null;
}

function isPoints(value: string): boolean {
  return /^\d{1,3}$/.test(value) && Number(value) <= TOTAL_POINTS;
}

function total(numbers: readonly number[]): number {
  return numbers.reduce((sum, number) => sum + number, 0);
}

function pointCount(points: number): string {
  return `${points} ${points === 1 ? "point" : "points"}`;
}
