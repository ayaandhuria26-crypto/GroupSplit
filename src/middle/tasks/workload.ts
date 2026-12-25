import { wholePercents } from "@/middle/report/wholePercents";
import { SIZE_POINTS } from "./agreement";

export type PersonLoad = {
  // Null for tasks without an owner.
  userId: string | null;
  name: string;
  points: number;
  // Whole percent of all the points in the project.
  percent: number;
};

type LoadTask = { size: keyof typeof SIZE_POINTS; ownerId: string | null; ownerName: string | null };

// How many task points each person has taken on. Every member is listed, even
// with nothing yet, then anyone who left but still owns tasks, then "No owner":
// tasks nobody has taken, and finished ones from a deleted account.
export function workloadByPerson(
  tasks: readonly LoadTask[],
  members: readonly { userId: string; name: string }[],
): PersonLoad[] {
  const loads = new Map<string | null, Omit<PersonLoad, "percent">>(
    members.map((member) => [member.userId, { ...member, points: 0 }]),
  );
  const unowned = { userId: null, name: "No owner", points: 0 };

  for (const task of tasks) {
    const points = SIZE_POINTS[task.size];
    if (task.ownerId === null) {
      unowned.points += points;
      continue;
    }
    const load = loads.get(task.ownerId) ?? { userId: task.ownerId, name: task.ownerName ?? "Former member", points: 0 };
    load.points += points;
    loads.set(task.ownerId, load);
  }

  const people = [...loads.values(), ...(unowned.points > 0 ? [unowned] : [])];
  const percents = wholePercents(people.map(({ points }) => points));
  return people.map((load, i) => ({ ...load, percent: percents[i] }));
}

export function pointsText(points: number): string {
  return `${points} ${points === 1 ? "point" : "points"}`;
}

// Something to compare with, not a rule. Points are whole numbers, so most
// projects can't be split exactly evenly.
export function evenSplitText(totalPoints: number, memberCount: number): string {
  const low = Math.floor(totalPoints / memberCount);
  if (low === 0) return "There’s less than one point per person so far.";
  const each = totalPoints % memberCount === 0 ? pointsText(low) : `${low} or ${pointsText(low + 1)}`;
  return `An even split is ${each} each. It doesn’t have to match exactly.`;
}
