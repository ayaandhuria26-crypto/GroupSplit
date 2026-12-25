import type { TaskChangeEntry } from "@/backend/projects/overview";
import { schoolDay } from "../schoolDay";

export type TaskChange = {
  id: number;
  text: string;
  // Only the day: teammates never see what time someone did something.
  day: string;
};

// The names of the people in the group now, by id.
type Names = ReadonlyMap<string, string>;

// Turns the log into plain sentences. Kinds of change this doesn't know are
// left out.
export function taskChanges(entries: readonly TaskChangeEntry[], names: Names, viewerId: string): TaskChange[] {
  return entries.flatMap((entry) => {
    const text = describe(entry, names, viewerId);
    return text ? [{ id: entry.id, text, day: schoolDay(new Date(entry.at)) }] : [];
  });
}

function describe({ action, actorId, details }: TaskChangeEntry, names: Names, viewerId: string): string | null {
  const { title, status, owner_id: owner = null, from = null, to = null } = details;
  if (action === "class_left") {
    const who = details.by_teacher ? "The teacher" : wordsFor(actorId, names, viewerId).start;
    return `${who} took the project out of its class.`;
  }
  if (!title) return null;

  const hasLeft = (id: string | null) => id === null || !names.has(id);
  // Two people who both left can't be told apart, so they read as the same one.
  const isActor = (id: string | null) => id !== null && (id === actorId || (hasLeft(id) && hasLeft(actorId)));

  const actor = wordsFor(actorId, names, viewerId).start;
  const giver = wordsFor(from, names, viewerId);
  const taker = wordsFor(to, names, viewerId);
  const task = `“${title}”`;
  const ownedTask = owner === null || isActor(owner) ? task : `${wordsFor(owner, names, viewerId).whose} task ${task}`;

  switch (action) {
    case "task_reassigned":
      if (isActor(to)) return from ? `${actor} took over ${task} from ${giver.middle}.` : `${actor} took ${task}.`;
      if (isActor(from)) return to ? `${actor} passed ${task} to ${taker.middle}.` : `${actor} gave ${task} back to the group.`;
      if (from === null) return `${actor} gave ${task} to ${taker.middle}.`;
      if (to === null) return `${actor} took ${task} off ${giver.whose} list.`;
      return `${actor} moved ${task} from ${giver.middle} to ${taker.middle}.`;
    case "task_reopened":
      return `${actor} reopened ${ownedTask}.`;
    case "task_deleted":
      return `${actor} deleted ${ownedTask}${status === "done" ? ", which was done" : ""}.`;
    case "class_joined":
      return `${actor} put the project in the class ${task}.`;
    default:
      return null;
  }
}

// The same person at the start of a sentence, in the middle, and as an owner.
function wordsFor(id: string | null, names: Names, viewerId: string) {
  if (id === viewerId) return { start: "You", middle: "you", whose: "your" };
  const name = id === null ? undefined : names.get(id);
  if (!name) return { start: "A former member", middle: "a former member", whose: "a former member’s" };
  return { start: name, middle: name, whose: `${name}’s` };
}
