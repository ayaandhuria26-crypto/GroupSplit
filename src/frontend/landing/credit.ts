// A small version of scoring/Contributions.py for the front page: one text by
// one writer, changed once by one other person. The numbers must match the ones
// used there.
const SAME_SENTENCE = 0.8;
const MOVED_RUN = 6;
const EDIT_CREDIT = 0.5;

// kept: the writer's word, untouched
// edited: still the writer's word, but the other person reworded it
// added: the other person's own word
export type Credit = "kept" | "edited" | "added";

type Span = { start: number; end: number };
type SplitText = { words: string[]; sentences: Span[] };

// Who gets each word of the new text, in order.
export function creditWords(before: string, after: string): Credit[] {
  const old = splitText(before);
  const now = splitText(after);
  const credits: (Credit | undefined)[] = now.words.map(() => undefined);

  // 1. Words that stayed the same keep their writer.
  const matches = matchingRuns(old.words, now.words);
  for (const match of matches) credits.fill("kept", match.now, match.now + match.length);

  // 2. So does a longer run of words that was only moved.
  const oldRuns = new Set(old.words.map((_, i) => runAt(old.words, i)));
  for (let i = 0; i + MOVED_RUN <= now.words.length; i++) {
    if (oldRuns.has(runAt(now.words, i))) credits.fill("kept", i, i + MOVED_RUN);
  }

  // 3. Everything else is a small rewording or new writing. Each sentence is
  // checked on its own.
  let oldEnd = 0;
  let nowEnd = 0;
  for (const match of [...matches, { old: old.words.length, now: now.words.length, length: 0 }]) {
    for (const sentence of now.sentences) {
      const start = Math.max(sentence.start, nowEnd);
      const end = Math.min(sentence.end, match.now);
      if (start >= end) continue;

      const newSentence = now.words.slice(sentence.start, sentence.end);
      const reworded = countReworded(old, { start: oldEnd, end: match.old }, newSentence);
      for (let i = start; i < end; i++) credits[i] ??= i - start < reworded ? "edited" : "added";
    }
    oldEnd = match.old + match.length;
    nowEnd = match.now + match.length;
  }

  return credits as Credit[];
}

// How much of the credit the other person gets, in percent. The same sum as
// scoring/content.py: an edited word is worth half a word.
export function editorShare(credits: Credit[]): number {
  const count = (credit: Credit) => credits.filter((other) => other === credit).length;
  const writer = count("kept") + count("edited");
  const editor = count("added") + count("edited") * EDIT_CREDIT;
  return credits.length === 0 ? 0 : (editor / (writer + editor)) * 100;
}

function splitText(text: string): SplitText {
  const words: string[] = [];
  const sentences: Span[] = [];

  for (const line of text.split("\n")) {
    let start = words.length;
    for (const word of line.split(/\s+/).filter(Boolean)) {
      words.push(word);
      if (/[.!?]["'”’)\]]*(\[\w+\])*$/.test(word)) {
        sentences.push({ start, end: words.length });
        start = words.length;
      }
    }
    if (start < words.length) sentences.push({ start, end: words.length });
  }

  return { words, sentences };
}

// If the changed stretch was part of a sentence that is still mostly the same,
// its words were reworded, not replaced.
function countReworded(old: SplitText, changed: Span, newSentence: string[]): number {
  for (const sentence of old.sentences) {
    const start = Math.max(sentence.start, changed.start);
    const end = Math.min(sentence.end, changed.end);
    if (start < end && similarity(old.words.slice(sentence.start, sentence.end), newSentence) >= SAME_SENTENCE) {
      return end - start;
    }
  }
  return 0;
}

function runAt(words: string[], start: number): string {
  return words.slice(start, start + MOVED_RUN).join(" ");
}

// From 0 (nothing in common) to 1 (identical), like ratio() in Python's difflib.
function similarity(a: string[], b: string[]): number {
  const same = matchingRuns(a, b).reduce((sum, match) => sum + match.length, 0);
  return (2 * same) / (a.length + b.length);
}

type Match = { old: number; now: number; length: number };

// How Python's difflib compares two lists: find the longest run of words both
// have, then do the same with what is left on each side of it.
function matchingRuns(a: string[], b: string[], inA = { start: 0, end: a.length }, inB = { start: 0, end: b.length }): Match[] {
  let best: Match = { old: inA.start, now: inB.start, length: 0 };
  for (let i = inA.start; i < inA.end; i++) {
    for (let j = inB.start; j < inB.end; j++) {
      let length = 0;
      while (i + length < inA.end && j + length < inB.end && a[i + length] === b[j + length]) length++;
      if (length > best.length) best = { old: i, now: j, length };
    }
  }
  if (best.length === 0) return [];

  return [
    ...matchingRuns(a, b, { start: inA.start, end: best.old }, { start: inB.start, end: best.now }),
    best,
    ...matchingRuns(a, b, { start: best.old + best.length, end: inA.end }, { start: best.now + best.length, end: inB.end }),
  ];
}
