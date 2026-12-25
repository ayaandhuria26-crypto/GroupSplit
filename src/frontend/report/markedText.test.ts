import { describe, expect, it } from "vitest";
import type { TextPiece } from "@/middle/report/types";
import { partsOf, runsOf, slideAbove, wordsBy } from "./markedText";

const piece = (by: string[], text: string, edited: string[] = []): TextPiece => ({ by, edited, text });
// A paragraph with that many words by one person.
const paragraph = (by: string, words: number): TextPiece[] => [piece([by], Array(words).fill("word").join(" "))];

describe("runsOf", () => {
  it("keeps an edited word in the mark of whoever wrote it", () => {
    const line = [piece(["maya"], "Dust storms"), piece(["maya"], "buried", ["leo"]), piece(["maya"], "farms."), piece(["leo"], "Roads too.")];
    expect(runsOf(line).map(({ by, pieces }) => [by, pieces.length])).toEqual([
      [["maya"], 3],
      [["leo"], 1],
    ]);
  });

  it("knows the same two people in any order, and keeps them apart from one of them", () => {
    const line = [piece(["maya", "leo"], "One"), piece(["leo", "maya"], "two"), piece(["maya"], "three")];
    expect(runsOf(line).map(({ pieces }) => pieces.length)).toEqual([2, 1]);
  });
});

describe("wordsBy", () => {
  it("counts words in all paragraphs, and an edited word for whoever wrote it", () => {
    const text = [[piece(["maya"], "Dust storms"), piece(["maya"], "buried", ["leo"])], [piece(["leo"], "Roads")], [piece(["maya"], "Farms")]];
    expect(wordsBy("maya", text)).toBe(4);
    expect(wordsBy("leo", text)).toBe(1);
    expect(wordsBy("sam", text)).toBe(0);
  });

  it("splits words that people typed at the same moment", () => {
    const text = [[piece(["maya", "leo"], "one two three four"), piece(["maya", "leo", "sam"], "one two three")]];
    expect(wordsBy("maya", text)).toBe(3);
    expect(wordsBy("sam", text)).toBe(1);
  });
});

describe("partsOf", () => {
  const shape = (...args: Parameters<typeof partsOf>) =>
    partsOf(...args).map(({ firstLine, lines, isLeftOut, isFolded }) => [
      firstLine,
      lines.length,
      isLeftOut ? "left out" : "shown",
      ...(isFolded ? ["folded"] : []),
    ]);

  it("keeps a short text in one piece", () => {
    expect(shape([paragraph("maya", 5), paragraph("leo", 5)], null, 100)).toEqual([[0, 2, "shown"]]);
    expect(partsOf([], null, 100)).toEqual([]);
  });

  it("folds a long text at the end of a paragraph", () => {
    const text = [paragraph("maya", 60), paragraph("leo", 60), paragraph("sam", 60), paragraph("maya", 1)];
    expect(shape(text, null, 100)).toEqual([
      [0, 2, "shown"],
      [2, 2, "shown", "folded"],
    ]);
  });

  it("doesn’t fold for only a few more words", () => {
    expect(shape([paragraph("maya", 100), paragraph("leo", 25)], null, 100)).toHaveLength(1);
    expect(shape([paragraph("maya", 100), paragraph("leo", 26)], null, 100)).toHaveLength(2);
  });

  it("leaves out paragraphs without the picked person, and keeps the ones they only edited", () => {
    const edited = [piece(["leo"], "Roads"), piece(["leo"], "too", ["maya"])];
    const text = [paragraph("leo", 5), paragraph("sam", 5), paragraph("maya", 5), edited, paragraph("leo", 5)];
    expect(shape(text, "maya", 100)).toEqual([
      [0, 2, "left out"],
      [2, 2, "shown"],
      [4, 1, "left out"],
    ]);
  });

  it("only counts the picked person’s paragraphs before it folds", () => {
    const text = [paragraph("leo", 500), paragraph("maya", 100), paragraph("leo", 500), paragraph("maya", 30)];
    expect(shape(text, "maya", 100)).toEqual([
      [0, 1, "left out"],
      [1, 1, "shown"],
      [2, 1, "left out", "folded"],
      [3, 1, "shown", "folded"],
    ]);
    expect(shape(text, "sam", 100)).toEqual([[0, 4, "left out"]]);
  });

  it("never drops a paragraph, because paper shows all of them", () => {
    const text = [paragraph("leo", 90), paragraph("maya", 90), paragraph("sam", 90), paragraph("maya", 90)];
    for (const person of [null, "maya", "sam", "alex"]) {
      expect(partsOf(text, person, 100).flatMap(({ lines }) => lines)).toEqual(text);
    }
  });
});

describe("slideAbove", () => {
  const labels = (text: TextPiece[][], slides: number[], person: string | null) => {
    const parts = partsOf(text, person, 1000);
    return parts.map(({ lines }, part) => lines.map((_, line) => slideAbove(slides, parts, part, line)));
  };
  const deck = [paragraph("maya", 3), paragraph("leo", 3), paragraph("leo", 3), paragraph("maya", 3)];

  it("names a slide above its first line", () => {
    expect(labels(deck, [0, 1], null)).toEqual([[1, 2, null, null]]);
  });

  it("names it again where it goes on after lines by others", () => {
    expect(labels(deck, [0, 1], "maya")).toEqual([[1], [2, null], [2]]);
  });

  it("skips slides without words, like one with only a picture", () => {
    expect(labels(deck, [0, 1, 1, 4], null)).toEqual([[1, 3, null, null]]);
  });

  it("names nothing in a Doc", () => {
    expect(labels(deck, [], "maya")).toEqual([[null], [null, null], [null]]);
  });
});
