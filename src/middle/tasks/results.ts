import type { TaskStatus } from "@/backend/tasks/queries";
import { listOf } from "./names";

// What the board says after someone presses a button.
export type TaskResult = {
  ok: boolean;
  message: string;
  // The card to point out, when it landed somewhere else on the board.
  movedTaskId?: string;
  // When it happened, so the same message twice in a row is still read out twice.
  at: number;
};

const TITLE_SHOWN = 60;

export function quoted(title: string): string {
  const letters = Array.from(title);
  if (letters.length <= TITLE_SHOWN) return `“${title}”`;
  return `“${letters.slice(0, TITLE_SHOWN).join("").trimEnd()}…”`;
}

export function movedMessage(title: string, from: TaskStatus, to: TaskStatus): string {
  if (to === "done") return `${quoted(title)} is done.`;
  if (to === "todo") return `${quoted(title)} is back in To do.`;
  return `${quoted(title)} is ${from === "done" ? "back" : "now"} in Doing.`;
}

export function takenMessage(title: string, groupSize: number): string {
  const again = groupSize > 1 ? " Everyone else needs to agree again, because the owner changed." : "";
  return `${quoted(title)} is yours now.${again}`;
}

// owners has one entry for every task that was given out.
export function splitMessage(owners: readonly string[], people: readonly { userId: string; name: string }[]): string {
  if (owners.length === 0) return "Someone else just took those tasks.";

  const counts = people
    .map(({ userId, name }) => ({ name, count: owners.filter((owner) => owner === userId).length }))
    .filter(({ count }) => count > 0)
    .map(({ name, count }) => `${count} for ${name}`);
  const them = owners.length === 1 ? "it" : "them";
  return `${taskCount(owners.length)} shared out: ${listOf(counts, counts.length)}. Everyone else needs to agree to ${them}.`;
}

export type AgreeToAllOutcome = {
  agreed: number;
  // Names of the tasks that changed after the page was opened.
  changed: string[];
  // Names of the tasks that couldn't be saved.
  failed: string[];
  deleted: number;
};

export function agreedToAllMessage({ agreed, changed, failed, deleted }: AgreeToAllOutcome): string {
  const sentences = [agreed === 0 ? "Nothing was agreed to." : `You agreed to ${taskCount(agreed)}.`];
  if (changed.length > 0) {
    const them = changed.length === 1 ? "it" : "them";
    sentences.push(`${listOf(changed.map(quoted))} changed after you opened the page. Check ${them} again, then agree.`);
  }
  if (failed.length > 0) sentences.push(`${listOf(failed.map(quoted))} didn’t save. Please try again.`);
  if (deleted > 0) sentences.push(`${taskCount(deleted)} ${deleted === 1 ? "was" : "were"} deleted in the meantime.`);
  return sentences.join(" ");
}

function taskCount(count: number): string {
  return `${count} ${count === 1 ? "task" : "tasks"}`;
}
