import type { SignalName, StoredReport, TaskTally } from "./types";

// The sentences in the report. They're put together from numbers by these
// rules, so no text or name ever goes to an AI.

// percent is their part of all the words the group wrote. Null when nobody has
// written anything yet.
export function workSentence({ percent, words, tasks }: { percent: number | null; words: number; tasks: TaskTally }): string {
  const writing = percent === null ? null : writingPart(percent, words);
  const wroteSomething = percent !== null && words > 0;

  if (tasks.done > 0) {
    const finished = `finished ${tasks.done} of ${tasks.total} ${tasks.total === 1 ? "task" : "tasks"}, ${onTimePart(tasks)}`;
    if (wroteSomething) return `${writing} and ${finished}.${notAgreedPart(tasks)}`;
    const start = `F${finished.slice(1)}.`;
    return writing ? `${start}${notAgreedPart(tasks)} ${writing}.` : `${start}${notAgreedPart(tasks)}`;
  }

  const open = tasks.total === 0 ? "No tasks" : `0 of ${tasks.total} ${tasks.total === 1 ? "task" : "tasks"} finished`;
  return writing ? `${writing}. ${open}.` : `${open}.`;
}

function writingPart(percent: number, words: number): string {
  if (words === 0) return "No words in the linked files";
  return percent === 0 ? "Wrote less than 1% of the group’s words" : `Wrote ${percent}% of the group’s words`;
}

function onTimePart({ done, onTime }: TaskTally): string {
  if (onTime === done) return done === 1 ? "on time" : "all on time";
  if (onTime === 0) return done === 1 ? "after it was due" : "all after they were due";
  return `${onTime} on time`;
}

function notAgreedPart({ done, notAgreed }: TaskTally): string {
  if (notAgreed === 0) return "";
  if (done === 1) return " It doesn’t count, because not everyone agreed to it.";
  const them = notAgreed === 1 ? "it" : "them";
  return ` ${notAgreed} of them ${notAgreed === 1 ? "doesn’t" : "don’t"} count, because not everyone agreed to ${them}.`;
}

export const SIGNAL_LABELS: Record<SignalName, string> = {
  content: "Writing",
  tasks: "Tasks",
  peer: "Teammates’ ratings",
  activity: "Days active",
  communication: "Staying in touch",
};

// Without "yet", so they're still right in a project that is turned in.
const EMPTY_SIGNALS: Record<Exclude<SignalName, "peer">, string> = {
  content: "Nobody has written in a linked file.",
  tasks: "There is no finished task that everyone agreed to.",
  activity: "Nobody has worked in a linked file.",
  communication: "There are no check-ins or comments on tasks.",
};

// Why a signal has no number. Without one it isn't counted, and the others count more.
export function missingSignalText(
  signal: SignalName,
  { ratingsOn, raters, members }: Pick<StoredReport, "ratingsOn" | "raters" | "members">,
): string {
  if (signal !== "peer") return EMPTY_SIGNALS[signal];
  if (!ratingsOn) return "Ratings are turned off for this project.";
  if (members.length < 3) return "Ratings need at least three people.";
  if (raters < members.length) return "Not everyone has rated their teammates.";
  return "In a group of three, a rating would show who gave it, so only your teacher gets to see this.";
}

const SIZE_SOURCES: Record<string, string> = {
  group_agreed: "the group",
  teacher: "the teacher",
  rubric: "the teacher’s rubric",
  ai: "an AI suggestion",
};

// Null when there are no tasks.
export function sizeSourceText(sources: StoredReport["sizeSources"]): string | null {
  const used = Object.entries(sources).filter(([, count]) => count > 0);
  if (used.length === 0) return null;
  if (used.length === 1) return `Task sizes came from ${SIZE_SOURCES[used[0][0]]}.`;
  const parts = used.map(([source, count]) => `${SIZE_SOURCES[source]} (${count})`);
  return `Task sizes came from ${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}.`;
}
