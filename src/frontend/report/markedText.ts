import type { TextPiece } from "@/middle/report/types";

// Cuts a file's text up for the page. A line is a paragraph, a heading, a bullet
// or a text box, and its pieces are in the order they're read in.

// Pieces next to each other by the same people. They get one mark together, so
// an edited word doesn't cut its writer's mark in two.
export type Run = { by: string[]; pieces: TextPiece[] };

export function runsOf(line: TextPiece[]): Run[] {
  const runs: Run[] = [];
  for (const piece of line) {
    const last = runs.at(-1);
    if (last && samePeople(last.by, piece.by)) last.pieces.push(piece);
    else runs.push({ by: piece.by, pieces: [piece] });
  }
  return runs;
}

function samePeople(some: string[], others: string[]): boolean {
  return some.length === others.length && some.every((id) => others.includes(id));
}

// Words are joined by single spaces.
function wordsIn(line: TextPiece[]): number {
  return line.reduce((sum, { text }) => sum + text.split(" ").length, 0);
}

// How many of the words are somebody's. What several people typed at once is
// split evenly, like everywhere in the report.
export function wordsBy(person: string, text: TextPiece[][]): number {
  const own = text.flat().filter(({ by }) => by.includes(person));
  return Math.round(own.reduce((sum, piece) => sum + wordsIn([piece]) / piece.by.length, 0));
}

function isAbout(line: TextPiece[], person: string): boolean {
  return line.some(({ by, edited }) => by.includes(person) || edited.includes(person));
}

// Lines next to each other that are shown the same way. "left out" are lines
// without the picked person, "folded" ones only show after pressing a button.
// Nothing is dropped, so that a printed page is complete.
export type Part = { firstLine: number; lines: TextPiece[][]; isLeftOut: boolean; isFolded: boolean };

export function partsOf(text: TextPiece[][], person: string | null, mostWords: number): Part[] {
  const isLeftOut = text.map((line) => person !== null && !isAbout(line, person));
  const total = text.reduce((sum, line, i) => sum + (isLeftOut[i] ? 0 : wordsIn(line)), 0);
  // A button for only a few more words would just be in the way.
  const isLong = total > mostWords * 1.25;

  const parts: Part[] = [];
  let words = 0;
  text.forEach((line, i) => {
    const isFolded = isLong && words >= mostWords;
    const last = parts.at(-1);
    if (last && last.isLeftOut === isLeftOut[i] && last.isFolded === isFolded) last.lines.push(line);
    else parts.push({ firstLine: i, lines: [line], isLeftOut: isLeftOut[i], isFolded });
    if (!isLeftOut[i]) words += wordsIn(line);
  });
  return parts;
}

// The number of the slide to name above a line of a deck: where the slide
// starts, and where it goes on after lines that were left out. Otherwise null.
export function slideAbove(slides: number[], parts: Part[], part: number, line: number): number | null {
  const slideOf = (at: number) => slides.findLastIndex((start) => start <= at) + 1;
  const at = parts[part].firstLine + line;
  const goesOn = line === 0 && parts[part - 1]?.isLeftOut === true;
  return slides.length > 0 && (goesOn || slideOf(at) !== slideOf(at - 1)) ? slideOf(at) : null;
}
