import { describe, expect, it } from "vitest";
import { barPieces, SAMPLE_PARAGRAPHS, wordShares } from "./sampleEssay";

describe("wordShares", () => {
  it("counts words per writer", () => {
    expect(
      wordShares([
        { by: "Maya", text: "one two three" },
        { by: "Leo", text: "four" },
      ]),
    ).toEqual([
      { name: "Maya", words: 3, percent: 75 },
      { name: "Leo", words: 1, percent: 25 },
      { name: "Sam", words: 0, percent: 0 },
    ]);
  });

  it("adds up to 100 for the essay on the front page", () => {
    const total = wordShares(SAMPLE_PARAGRAPHS.flat()).reduce((sum, share) => sum + share.percent, 0);
    expect(total).toBe(100);
  });
});

describe("barPieces", () => {
  it("puts each writer's sentences next to each other, in the order of the bar", () => {
    expect(
      barPieces([
        { by: "Leo", text: "one two" },
        { by: "Maya", text: "three" },
        { by: "Leo", text: "four" },
        { by: "Maya", text: "five six seven" },
      ]),
    ).toEqual([
      { by: "Leo", words: 2, before: { inText: 0, sorted: 4 } },
      { by: "Maya", words: 1, before: { inText: 2, sorted: 0 } },
      { by: "Leo", words: 1, before: { inText: 3, sorted: 6 } },
      { by: "Maya", words: 3, before: { inText: 4, sorted: 1 } },
    ]);
  });

  it("leaves no hole between the sorted pieces of the front page's essay", () => {
    const pieces = barPieces(SAMPLE_PARAGRAPHS.flat()).sort((a, b) => a.before.sorted - b.before.sorted);
    let end = 0;
    for (const { words, before } of pieces) {
      expect(before.sorted).toBe(end);
      end += words;
    }
  });
});
