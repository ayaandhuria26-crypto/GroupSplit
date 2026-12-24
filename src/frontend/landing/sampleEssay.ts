// The made-up essay on the front page. The shares under it are counted from
// these sentences, so the picture always adds up.

export const SAMPLE_WRITERS = ["Maya", "Leo", "Sam"] as const;
export type SampleWriter = (typeof SAMPLE_WRITERS)[number];

export const SAMPLE_PARAGRAPHS: { by: SampleWriter; text: string }[][] = [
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

// Whole percents that add up to 100: the largest leftovers are rounded up.
export function wordShares(
  sentences: readonly { by: SampleWriter; text: string }[],
): { name: SampleWriter; percent: number }[] {
  const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
  const total = sentences.reduce((sum, sentence) => sum + words(sentence.text), 0);

  const shares = SAMPLE_WRITERS.map((name) => {
    const written = sentences.filter((sentence) => sentence.by === name).reduce((sum, { text }) => sum + words(text), 0);
    const exact = (written / total) * 100;
    return { name, percent: Math.floor(exact), leftover: exact % 1 };
  });

  const missing = 100 - shares.reduce((sum, share) => sum + share.percent, 0);
  const roundUp = [...shares].sort((a, b) => b.leftover - a.leftover).slice(0, missing);
  return shares.map((share) => ({ name: share.name, percent: share.percent + (roundUp.includes(share) ? 1 : 0) }));
}
