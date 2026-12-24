import { describe, expect, it } from "vitest";
import { SAMPLE_PARAGRAPHS, wordShares } from "./sampleEssay";

describe("wordShares", () => {
  it("counts words per writer", () => {
    expect(
      wordShares([
        { by: "Maya", text: "one two three" },
        { by: "Leo", text: "four" },
      ]),
    ).toEqual([
      { name: "Maya", percent: 75 },
      { name: "Leo", percent: 25 },
      { name: "Sam", percent: 0 },
    ]);
  });

  it("adds up to 100 for the essay on the front page", () => {
    const total = wordShares(SAMPLE_PARAGRAPHS.flat()).reduce((sum, share) => sum + share.percent, 0);
    expect(total).toBe(100);
  });
});
