// The made-up essay on the front page. The shares under it are counted from
// these sentences, so the picture always adds up.

export const SAMPLE_WRITERS = ["Maya", "Leo", "Sam"] as const;
export type SampleWriter = (typeof SAMPLE_WRITERS)[number];
type Sentence = { by: SampleWriter; text: string };

export const SAMPLE_PARAGRAPHS: Sentence[][] = [
  [
    { by: "Maya", text: "In the 1930s, huge dust storms buried farms across the Great Plains." },
    { by: "Leo", text: "Farmers had plowed up the grass that held the soil down, and then the rain stopped." },
  ],
  [
    { by: "Sam", text: "On April 14, 1935, a wall of dust turned the afternoon as dark as night." },
    { by: "Maya", text: "People called it Black Sunday. By 1940, about 2.5 million of them had left the Plains." },
  ],
  [{ by: "Maya", text: "Later, the government paid farmers to protect their soil so it wouldn\u2019t blow away again." }],
];

const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;
const totalWords = (sentences: readonly Sentence[]) => sentences.reduce((sum, { text }) => sum + countWords(text), 0);

// Whole percents that add up to 100: the largest leftovers are rounded up.
export function wordShares(sentences: readonly Sentence[]): { name: SampleWriter; words: number; percent: number }[] {
  const total = totalWords(sentences);

  const shares = SAMPLE_WRITERS.map((name) => {
    const words = totalWords(sentences.filter(({ by }) => by === name));
    const exact = (words / total) * 100;
    return { name, words, percent: Math.floor(exact), leftover: exact % 1 };
  });

  const missing = 100 - shares.reduce((sum, share) => sum + share.percent, 0);
  const roundUp = [...shares].sort((a, b) => b.leftover - a.leftover).slice(0, missing);
  return shares.map((share) => ({
    name: share.name,
    words: share.words,
    percent: share.percent + (roundUp.includes(share) ? 1 : 0),
  }));
}

// Every sentence is one piece of the bar above the essay, as wide as its number
// of words. `before` says how many words come before it: in the text, and once
// the pieces are sorted so that every writer's own lie next to each other.
export function barPieces(sentences: readonly Sentence[]) {
  const sorted = SAMPLE_WRITERS.flatMap((name) => sentences.filter(({ by }) => by === name));
  const wordsBefore = (list: readonly Sentence[], sentence: Sentence) => totalWords(list.slice(0, list.indexOf(sentence)));

  return sentences.map((sentence) => ({
    by: sentence.by,
    words: countWords(sentence.text),
    before: { inText: wordsBefore(sentences, sentence), sorted: wordsBefore(sorted, sentence) },
  }));
}
