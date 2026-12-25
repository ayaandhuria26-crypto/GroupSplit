import type { TaskSize } from "@/backend/tasks/queries";
import { guessSize, type SizeGuess } from "@/middle/sizes/guess";
import { TASK_DESCRIPTION_MAX, TASK_TITLE_MAX } from "@/middle/tasks/validation";

// Finds the tasks in a rubric or an assignment sheet by a few fixed rules. Where the
// sheet gives no points, our own small AI guesses the size (sizes/guess.ts). All of it
// runs in the browser, so nothing is sent anywhere. The group checks the list before
// anything is saved.

// "guess" is null when the size comes from the points, or when the AI had no idea.
export type FoundTask = { title: string; details: string; size: TaskSize; guess: SizeGuess | null };

export const MOST_TASKS = 25;

type Line = { text: string; isItem: boolean; points: number | null };

// "- ", "• ", "3. ", "b) ", "(2) "
const BULLET = /^\s*(?:[-–—*•◦▪●○■□]|\(?(?:\d{1,2}|[a-z])[.)])\s+/i;
// "20 points", "/20", "(20)", "15%"
const POINTS = /(?:\/\s*(\d{1,3})\b)|(?:\b(\d{1,3})\s*(?:points?|pts?\b|marks?|%))|(?:[([]\s*(\d{1,3})\s*[)\]])/i;
// "15 to 20 points" is one of the levels in a table. The highest number is what it's worth.
const LEVELS = /(\d{1,3})\s*(?:-|–|to)\s*(\d{1,3})\s*(?:points?|pts?\b|marks?)/i;
// Lines about the assignment itself, not about work. Most of these words only
// count when nothing or a colon comes after them: "Class" does, and "Class
// presentation" is work.
const NOT_WORK =
  /^(?:(?:total|due|period \d)\b|(?:names?|date|class|period|teacher|student|group members?|rubric|criteria|category|categories|points?|score|grade|comments?|excellent|good|fair|poor|proficient|developing|beginning|advanced|exemplary|needs improvement|directions|instructions|overview|introduction to the project|assignment|requirements|objective|goal|materials)(?:\s*[:_]|\s+[–—-]|\s*$))/i;

export function readRubric(text: string): FoundTask[] {
  const lines = text.split(/\r?\n/).map(toLine).filter(({ text }) => text !== "");

  // The best sign of a task is what the sheet itself points out: lines with
  // points, or else a list. Without either, every line that says enough counts.
  const work = lines.filter((line) => !NOT_WORK.test(line.text));
  const isTask = [
    (line: Line) => line.points !== null,
    (line: Line) => line.isItem,
    (line: Line) => line.text.split(" ").length >= 3,
  ].find((test) => work.filter(test).length >= 2);
  if (!isTask) return [];

  const found: (Line & { more: string[] })[] = [];
  for (const line of lines) {
    if (NOT_WORK.test(line.text)) continue;
    if (isTask(line)) found.push({ ...line, more: [] });
    // What stands under a task explains it.
    else found.at(-1)?.more.push(line.text);
  }

  const average = found.reduce((sum, { points }) => sum + (points ?? 0), 0) / found.length;
  const titles = new Set<string>();
  return found
    .map(({ text, points, more }) => {
      const [title, rest] = splitTitle(text);
      const hasPoints = points !== null && average > 0;
      const guess = hasPoints ? null : guessSize(title);
      return {
        title: title.slice(0, TASK_TITLE_MAX),
        details: [rest, ...more].filter(Boolean).join("\n").slice(0, TASK_DESCRIPTION_MAX),
        size: hasPoints ? sizeByPoints(points / average) : (guess?.size ?? "M"),
        guess,
      };
    })
    .filter(({ title }) => title !== "" && !titles.has(title.toLowerCase()) && titles.add(title.toLowerCase()))
    .slice(0, MOST_TASKS);
}

// A table that is copied from a Doc has a tab between its cells.
function toLine(raw: string): Line {
  const cells = raw.split("\t").map((cell) => cell.trim()).filter(Boolean);
  const isItem = BULLET.test(raw);
  const text = (cells[0] ?? "").replace(BULLET, "");
  const points = pointsIn(text) ?? cells.slice(1).map(pointsIn).find((found) => found !== null) ?? null;
  const rest = cells.slice(1).filter((cell) => !/^\/?\s*\d{1,3}\s*(?:points?|pts?|%)?$/i.test(cell));
  // Only the first cell after the name. The others are the levels below it.
  const words = withoutPoints(text) + (rest[0] ? `: ${withoutPoints(rest[0])}` : "");
  return { text: words.trim(), isItem, points };
}

function pointsIn(text: string): number | null {
  const levels = LEVELS.exec(text);
  if (levels) return Math.max(Number(levels[1]), Number(levels[2]));
  const match = POINTS.exec(text);
  return match && Number(match[1] ?? match[2] ?? match[3]);
}

function withoutPoints(text: string): string {
  return text
    .replace(/[([]?\s*(?:worth\s+)?(?:\/\s*\d{1,3}|\d{1,3}(?:\s*(?:-|–|to)\s*\d{1,3})?\s*(?:points?|pts?\b\.?|marks?|%))\s*[)\]]?/gi, " ")
    .replace(/[([]\s*\d{1,3}\s*[)\]]/g, " ")
    .replace(/\s+([:.,;])/g, "$1")
    .replace(/\s+/g, " ")
    .replace(/^[\s:,;–—-]+|[\s:,;–—-]+$/g, "")
    .trim();
}

// "Sources: at least three" is a name with an explanation.
function splitTitle(text: string): [string, string] {
  const match = /^(.{3,80}?)(?::|\s[–—-])\s+(.+)$/.exec(text);
  if (match) return [match[1].trim(), match[2].trim()];
  const [first, ...rest] = text.split(/(?<=[.!?])\s+/);
  return [first.replace(/\.$/, ""), rest.join(" ")];
}

function sizeByPoints(timesAverage: number): TaskSize {
  if (timesAverage < 0.7) return "S";
  return timesAverage > 1.4 ? "L" : "M";
}
