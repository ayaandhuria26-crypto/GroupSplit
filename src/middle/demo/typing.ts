import type { Person } from "./story";

// How a made-up file came about, written down as what people did in it. Going
// through the steps gives the copies that the regular check would have saved.

type Change = (text: string) => string;

export type Step = {
  // A school day of the project and a time in New York.
  day: number;
  time: string;
  // More than one when they worked at the same moment.
  by: Person[];
  // What changed by the first check, by the next one, and so on.
  changes: Change[];
};

// The regular check looks at a file every two minutes.
export const CHECK_EVERY_MS = 2 * 60_000;

// What someone types between two checks, which is 30 words a minute.
const WORDS_PER_CHECK = 60;

// Someone types for a while, so the text arrives in several copies. It goes to
// the end of the file, or below the line that starts with `below`.
export function typed(day: number, time: string, by: Person[], text: string, below?: string): Step {
  const soFar = textAtEachCheck(text);
  const changes = soFar.map((part, index) => (index === 0 ? add(part, below) : replace(soFar[index - 1], part)));
  return { day, time, by, changes };
}

// The whole text is there at the next check.
export function pasted(day: number, time: string, by: Person[], text: string): Step {
  return { day, time, by, changes: [add(text)] };
}

export function reworded(day: number, time: string, by: Person[], from: string, to: string): Step {
  return { day, time, by, changes: [replace(from, to)] };
}

// Takes out the line that starts with these words.
export function removed(day: number, time: string, by: Person[], start: string): Step {
  return {
    day,
    time,
    by,
    changes: [
      (text) => {
        const lines = text.split("\n");
        lines.splice(findLine(lines, start), 1);
        return lines.join("\n");
      },
    ],
  };
}

// Puts everything from the first to the last of these lines above another one.
export function moved(
  day: number,
  time: string,
  by: Person[],
  { from, to, above }: { from: string; to: string; above: string },
): Step {
  return {
    day,
    time,
    by,
    changes: [
      (text) => {
        const lines = text.split("\n");
        const first = findLine(lines, from);
        const part = lines.splice(first, findLine(lines, to) - first + 1);
        lines.splice(findLine(lines, above), 0, ...part);
        return lines.join("\n");
      },
    ],
  };
}

// The text at every check while someone types it, up to the end of a sentence.
function textAtEachCheck(text: string): string[] {
  const parts: string[] = [];
  let soFar = "";
  let words = 0;
  for (const sentence of text.split(/(?<=[.!?] |\n)/)) {
    soFar += sentence;
    words += sentence.trim().split(/\s+/).length;
    if (words >= WORDS_PER_CHECK) {
      parts.push(soFar.trimEnd());
      words = 0;
    }
  }
  if (words > 0) parts.push(text);
  return parts;
}

function add(lines: string, below?: string): Change {
  return (text) => {
    const all = text.split("\n");
    all.splice(below ? findLine(all, below) + 1 : all.length, 0, lines);
    return all.join("\n");
  };
}

// A step that doesn't fit the text stops the tests, so the story can't go
// wrong without anybody noticing.
function replace(from: string, to: string): Change {
  return (text) => {
    const [before, after, ...more] = text.split(from);
    if (after === undefined || more.length > 0) throw new Error(`“${from}” isn’t in the text exactly once`);
    return before + to + after;
  };
}

function findLine(lines: string[], start: string): number {
  const index = lines.findIndex((line) => line.startsWith(start));
  if (index === -1) throw new Error(`No line starts with “${start}”`);
  return index;
}
