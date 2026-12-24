import { describe, expect, it } from "vitest";
import { creditWords, editorShare } from "./credit";
import { FIXED, MAYAS_SENTENCE, REWORDED, REWRITTEN } from "./mayasSentence";

const TWO_SENTENCES = "Dust fell for days. Nobody could see their own hands in the street.";

// One letter per word: k = kept, e = edited, a = added.
const letters = (before: string, after: string) =>
  creditWords(before, after)
    .map((credit) => credit[0])
    .join("");

describe("creditWords and editorShare", () => {
  // The expected letters and percents came out of scoring/Contributions.py and
  // scoring/content.py, run on the same sentences.
  it.each([
    ["nothing changed", MAYAS_SENTENCE, MAYAS_SENTENCE, "kkkkkkkkkkkk", 0],
    ["a fixed typo", MAYAS_SENTENCE, FIXED, "kkkkkkekkkkk", 4],
    ["two reworded words", MAYAS_SENTENCE, REWORDED, "kkkekkekkkkk", 7.69],
    [
      "a third changed word, which is one too many",
      MAYAS_SENTENCE,
      "In the 1930s, giant dust storms buried towns across the Great Plains.",
      "kkkakkaakkkk",
      25,
    ],
    ["a rewrite that keeps one word", MAYAS_SENTENCE, REWRITTEN, "aaaaaaaaakaa", 91.67],
    [
      "a fix with an extra word",
      MAYAS_SENTENCE,
      "In the 1930s, huge dust storms buried whole farms across the Great Plains.",
      "kkkkkkeakkkkk",
      11.11,
    ],
    ["a new sentence at the end", MAYAS_SENTENCE, `${MAYAS_SENTENCE} It was awful.`, "kkkkkkkkkkkkaaa", 20],
    [
      "six words in a row moved",
      MAYAS_SENTENCE,
      "burried farms across the Great Plains. In the 1930s, huge dust storms",
      "kkkkkkkkkkkk",
      0,
    ],
    [
      "three words moved, a known gap in the rule",
      MAYAS_SENTENCE,
      "Huge dust storms burried farms across the Great Plains in the 1930s.",
      "akkkkkkkaaaa",
      41.67,
    ],
    [
      "one of two sentences reworded",
      TWO_SENTENCES,
      "Dust fell for days. Nobody could see their own feet in the street.",
      "kkkkkkkkkekkk",
      3.7,
    ],
    [
      "one of two sentences replaced, on its own line",
      TWO_SENTENCES,
      "It got dark at noon.\nNobody could see their own hands in the street.",
      "aaaaakkkkkkkkk",
      35.71,
    ],
  ])("agrees with the Python version: %s", (_, before, after, expected, percent) => {
    expect(letters(before, after)).toBe(expected);
    expect(editorShare(creditWords(before, after))).toBeCloseTo(percent, 1);
  });

  it("gives nobody anything for an empty text", () => {
    expect(creditWords(MAYAS_SENTENCE, "  \n ")).toEqual([]);
    expect(editorShare([])).toBe(0);
  });
});
