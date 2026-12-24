import type { FileProblem } from "./rules";

// Turns what happened to each picked file into one short answer, for example:
// "Linked 2 files." and "“Notes” wasn’t linked because you can only view it."

export type PickedFileOutcome = { name: string; problem: FileProblem | null };

export type ResultLine = { tone: "good" | "plain" | "problem"; text: string; fix?: string };

type Reason = { one: string; many: string; fix: string };

const WHY_NOT: Record<Exclude<FileProblem, "already_linked">, Reason> = {
  unsupported_type: {
    one: "it isn’t a Google Doc or Google Slides",
    many: "they aren’t Google Docs or Google Slides",
    fix: "GroupSplit can only track those two for now.",
  },
  trashed: {
    one: "it’s in the trash",
    many: "they’re in the trash",
    fix: "Restore from the trash in Google Drive, then link again.",
  },
  cannot_edit: {
    one: "you can only view it",
    many: "you can only view them",
    fix: "Ask the owner for edit access, then link again.",
  },
  cannot_read_history: {
    one: "Google won’t show you its version history",
    many: "Google won’t show you their version history",
    fix: "Ask the owner for edit access, then link again.",
  },
  not_found: {
    one: "GroupSplit couldn’t open it",
    many: "GroupSplit couldn’t open them",
    fix: "Pick again from the list. If that doesn’t help, ask the owner for edit access.",
  },
  unavailable: {
    one: "something went wrong on our side",
    many: "something went wrong on our side",
    fix: "Try again in a moment.",
  },
};

export function summarizeLinks(outcomes: PickedFileOutcome[]): ResultLine[] {
  const lines: ResultLine[] = [];

  const linked = namesWith(outcomes, null);
  if (linked.length === 1) lines.push({ tone: "good", text: `Linked ${list(linked)}.` });
  if (linked.length > 1) lines.push({ tone: "good", text: `Linked ${linked.length} files.` });

  const already = namesWith(outcomes, "already_linked");
  if (already.length > 0) {
    lines.push({ tone: "plain", text: `${list(already)} ${already.length === 1 ? "was" : "were"} already linked.` });
  }

  for (const [problem, reason] of Object.entries(WHY_NOT)) {
    const names = namesWith(outcomes, problem as FileProblem);
    if (names.length === 0) continue;
    const text =
      names.length === 1
        ? `${list(names)} wasn’t linked because ${reason.one}.`
        : `${list(names)} weren’t linked because ${reason.many}.`;
    lines.push({ tone: "problem", text, fix: reason.fix });
  }
  return lines;
}

function namesWith(outcomes: PickedFileOutcome[], problem: FileProblem | null): string[] {
  return outcomes.filter((outcome) => outcome.problem === problem).map((outcome) => outcome.name);
}

const listFormat = new Intl.ListFormat("en-US");

function list(names: string[]): string {
  return listFormat.format(names.map((name) => `“${shorten(name)}”`));
}

const LONGEST_NAME = 60;

// Drive titles can be whole paragraphs. Array.from keeps emoji in one piece.
function shorten(name: string): string {
  const letters = Array.from(name);
  return letters.length <= LONGEST_NAME ? name : `${letters.slice(0, LONGEST_NAME - 1).join("").trimEnd()}…`;
}
