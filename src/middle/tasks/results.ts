import type { TaskStatus } from "@/backend/tasks/queries";
import { listOf } from "./names";
import type { SplitPlan } from "./split";

// What the board says after someone presses a button.
export type TaskResult = {
  ok: boolean;
  message: string;
  // The card to point out, when it landed somewhere else on the board.
  movedTaskId?: string;
  // What Auto-split would do. Nothing has changed yet.
  plan?: SplitPlan;
  // What Auto-split just gave out, for the "Undo" button. See split.ts.
  undo?: string[];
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

// count is how many tasks were given out, and planned how many it should have
// been. Who gets what was on the page before, so this doesn't repeat it.
export function splitMessage(count: number, planned: number): string {
  if (count === 0) return "Someone else just took those tasks.";
  const shared = `${taskCount(count)} shared out. Everyone else needs to agree to ${count === 1 ? "it" : "them"}.`;
  const missed = planned - count;
  return missed > 0 ? `${shared} ${taskCount(missed)} changed in the meantime, so check the board.` : shared;
}

export function undoneMessage(count: number, planned: number): string {
  if (count === 0) return "Nothing was undone, because somebody already started or changed those tasks.";
  const undone = `Undone. Nobody has ${count === 1 ? "that task" : `those ${count} tasks`} now.`;
  const kept = planned - count;
  return kept > 0 ? `${undone} ${taskCount(kept)} stayed, because somebody already started or changed ${kept === 1 ? "it" : "them"}.` : undone;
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
