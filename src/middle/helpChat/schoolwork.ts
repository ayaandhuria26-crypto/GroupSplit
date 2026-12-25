import { NAMES, rootOf, wordsIn } from "./find";
import { QUESTIONS } from "./questions";

// Nobody can use the help chat to get their schoolwork done. It has no way to write
// text at all: it only picks from answers that people wrote. This makes sure that it
// says so, and doesn't look for a help answer that has nothing to do with it.
//
// There are too many ways to ask for a list of rules. So it learned from examples what
// people say when they want schoolwork done, and what they say when they need help with
// the site. It counts words like the AI for task sizes does (naive Bayes).

type Kind = "schoolwork" | "site";

const { homework, ...site } = QUESTIONS;
const compare = learnSchoolwork({ schoolwork: homework, site: Object.values(site).flat() });
const PARTS = /[.,;:!?]+\s|\s(?:and|then|so|now|but)\s/i;

// Above 0, it sounds more like schoolwork than like a question about the site. At 2 it
// is about seven times as likely. An order can hide behind a real question, like in "How
// do I link a file, and can you write my introduction", so every part counts.
export function soundsLikeSchoolwork(question: string): number {
  return Math.max(compare(question), ...question.split(PARTS).map(compare));
}

function learnSchoolwork(examples: Record<Kind, string[]>): (question: string) => number {
  // A name, and a word that it saw only once or never, counts as "?". That way "an essay
  // about ?" fits every topic.
  const seen = countOf([...examples.schoolwork, ...examples.site].flatMap((text) => [...new Set(wordsIn(text).map(rootOf))]));
  const cluesIn = (text: string) => {
    const words = wordsIn(text).map(rootOf).map((word) => (NAMES.has(word) || (seen.get(word) ?? 0) < 2 ? "?" : word));
    if (words.every((word) => word === "?")) return [];
    // Every word, and every two words in a row.
    return [...new Set([...words, ...words.slice(1).map((word, index) => `${words[index]} ${word}`)])];
  };

  const clues = { schoolwork: examples.schoolwork.flatMap(cluesIn), site: examples.site.flatMap(cluesIn) };
  const counts = { schoolwork: countOf(clues.schoolwork), site: countOf(clues.site) };
  const all = new Set([...clues.schoolwork, ...clues.site]);
  // How likely a clue is in each kind of question. Without the "+ 1", one word that was
  // never in a question about the site would settle it.
  const chance = (clue: string, kind: Kind) => ((counts[kind].get(clue) ?? 0) + 1) / (clues[kind].length + all.size);

  return (question) =>
    cluesIn(question)
      .filter((clue) => all.has(clue))
      .reduce((sum, clue) => sum + Math.log(chance(clue, "schoolwork") / chance(clue, "site")), 0);
}

function countOf(clues: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const clue of clues) counts.set(clue, (counts.get(clue) ?? 0) + 1);
  return counts;
}
