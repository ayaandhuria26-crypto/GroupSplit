import { describe, expect, it } from "vitest";
import { creditWords } from "./credit";
import { explainCredit } from "./explainCredit";
import { FIXED, MAYAS_SENTENCE, REWORDED, REWRITTEN } from "./mayasSentence";

const explain = (after: string) => {
  const { verdict, detail } = explainCredit(MAYAS_SENTENCE, after, creditWords(MAYAS_SENTENCE, after));
  return `${verdict} ${detail}`;
};

describe("explainCredit", () => {
  it.each([
    ["the start", MAYAS_SENTENCE, "Maya wrote all 12 words. Change something and see who gets the credit."],
    ["a fixed typo", FIXED, "Still Maya’s. The word you changed counts as editing."],
    ["a small rewording", REWORDED, "Still Maya’s. The 2 words you changed count as editing."],
    ["a rewrite", REWRITTEN, "Now it’s mostly yours. You wrote 11 of the 12 words. The other one is still Maya’s."],
    ["all new words", "Nothing like it was ever seen.", "Now it’s yours. You wrote all 6 words."],
    ["one new word", "Dust!", "Now it’s yours. You wrote the only word."],
    [
      "a sentence added after it",
      `${MAYAS_SENTENCE} It was awful.`,
      "Part of it is yours. You wrote 3 of the 15 words. The other 12 are still Maya’s.",
    ],
    [
      "a fix and a new word together",
      "In the 1930s, huge dust storms buried whole farms across the Great Plains.",
      "Part of it is yours. You wrote 1 of the 13 words. The other 12 are still Maya’s, even the 1 you edited.",
    ],
    [
      "words taken off the end",
      "In the 1930s, huge dust storms",
      "Still Maya’s. You only took words out. That doesn’t earn credit.",
    ],
    [
      "a longer piece moved",
      "burried farms across the Great Plains. In the 1930s, huge dust storms",
      "Still Maya’s. Moving words around doesn’t make them yours.",
    ],
    [
      "a few words moved",
      "Huge dust storms burried farms across the Great Plains in the 1930s.",
      "You found a gap. Moving just a few words still fools the rule. It counts 5 of the 12 as yours.",
    ],
    ["everything deleted", " ", "Nothing left to count. Deleted words don’t give anyone credit."],
  ])("explains %s", (_, after, expected) => {
    expect(explain(after)).toBe(expected);
  });

  it("doesn't mistake a dropped comma for moved words", () => {
    expect(explain(MAYAS_SENTENCE.replace("1930s,", "1930s"))).toBe(
      "Still Maya’s. The word you changed counts as editing.",
    );
  });
});
