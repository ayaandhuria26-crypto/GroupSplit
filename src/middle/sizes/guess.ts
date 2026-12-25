import type { TaskSize } from "@/backend/tasks/queries";
import { TASK_TITLE_MAX } from "@/middle/tasks/validation";
import { EXAMPLES } from "./examples";

// GroupSplit's own small AI model. It guesses from its name how big a task is.
//
// It learned by reading the made-up tasks in examples.ts and counting their words.
// "Whole" and "build" are mostly in large tasks, "print" and "title" in small ones.
// For a new task it checks which size its words fit best. This way of learning is
// called naive Bayes. It is part of the site, so nothing is sent to an AI company, and
// it only suggests: people pick the size, and the whole group agrees to it.

export type SizeGuess = { size: TaskSize; because: string[] };

type Counts = Record<TaskSize, number>;
type SizeModel = { clues: Map<string, Counts>; total: Counts };

const SIZES: TaskSize[] = ["S", "M", "L"];
// When the model is less sure than this, it says nothing.
const SURE_ENOUGH = 0.6;
// A word is only named as a reason when it fits this much better than the other sizes.
const CLEAR_REASON = 1.5;
// These words are in tasks of every size, so they say nothing about it.
const FILLER = new Set(
  "a an and as at by do does for from how if in into is it its me my of on or our so that the to us we what when who with you your".split(" "),
);
const NUMBERS = "zero one two three four five six seven eight nine ten".split(" ");

const MODEL = learnSizes(EXAMPLES);

export function learnSizes(examples: Record<TaskSize, string[]>): SizeModel {
  const model: SizeModel = { clues: new Map(), total: { S: 0, M: 0, L: 0 } };

  for (const size of SIZES) {
    for (const title of examples[size]) {
      for (const clue of cluesIn(wordsIn(title)).keys()) {
        const counts = model.clues.get(clue) ?? { S: 0, M: 0, L: 0 };
        counts[size] += 1;
        model.clues.set(clue, counts);
        model.total[size] += 1;
      }
    }
  }
  return model;
}

// Null when the model doesn't know the words, or isn't sure enough.
export function guessSize(title: string, { clues, total }: SizeModel = MODEL): SizeGuess | null {
  const words = wordsIn(title);
  const known = [...cluesIn(words)].filter(([clue]) => clues.has(clue));

  // How likely this clue is in a task of this size. Without the "+ 1", one word that
  // was never in a small task would rule out "small" for good.
  const chance = (clue: string, size: TaskSize) => ((clues.get(clue)?.[size] ?? 0) + 1) / (total[size] + clues.size);
  // How well a size fits all the clues together: their chances, multiplied.
  const fit = (size: TaskSize) => known.reduce((product, [clue]) => product * chance(clue, size), 1);

  const [best, ...others] = [...SIZES].sort((a, b) => fit(b) - fit(a));
  const sure = fit(best) / (fit("S") + fit("M") + fit("L"));
  if (sure < SURE_ENOUGH) return null;

  // The words that speak most for this size. Words from several examples are better
  // reasons than rare ones, and one word is better than two in a row.
  const pull = (clue: string) => chance(clue, best) / Math.max(...others.map((size) => chance(clue, size)));
  const seen = (clue: string) => SIZES.reduce((sum, size) => sum + (clues.get(clue)?.[size] ?? 0), 0);
  const reasons = known.filter(([clue]) => pull(clue) > CLEAR_REASON).sort(([a], [b]) => pull(b) - pull(a));
  const often = reasons.filter(([clue]) => seen(clue) >= 3);
  const named = often.length > 0 ? often : reasons;
  const single = named.filter(([, typed]) => typed.length === 1);
  const because = (single.length > 0 ? single : named).flatMap(([, typed]) => typed).slice(0, 2);

  return { size: best, because: because.sort((a, b) => words.indexOf(a) - words.indexOf(b)) };
}

// Speaks up when a whole essay is called small, or a title slide large. One size
// apart is a matter of taste, so then it says nothing.
export function secondOpinion(title: string, size: TaskSize): SizeGuess | null {
  const guess = guessSize(title);
  const isFarOff = guess !== null && guess.size !== size && guess.size !== "M" && size !== "M";
  return isFarOff ? guess : null;
}

function wordsIn(title: string): string[] {
  const words = title.slice(0, TASK_TITLE_MAX).toLowerCase().replace(/['’]s\b/g, "").match(/[\p{L}\d]+/gu) ?? [];
  return words.filter((word) => !FILLER.has(word));
}

// Every word, and every two words in a row. "Title slides" gives title, slide and
// "title slide". Next to each stand the words the way they were typed.
function cluesIn(words: string[]): Map<string, string[]> {
  const clues = new Map<string, string[]>();
  words.forEach((word, index) => {
    clues.set(rootOf(word), [word]);
    if (index > 0) clues.set(`${rootOf(words[index - 1])} ${rootOf(word)}`, [words[index - 1], word]);
  });
  return clues;
}

// "Slides" and "slide" are the same word, and so are "3" and "three".
function rootOf(word: string): string {
  return (NUMBERS[Number(word)] ?? word).replace(/(?<=.{3})(?:ing|ed|es|e|s)$/, "");
}
