import { describe, expect, it } from "vitest";
import { partsOf, wholePercents } from "./wholePercents";

describe("wholePercents", () => {
  it("adds up to 100", () => {
    expect(wholePercents([38.2, 31.4, 23.6, 6.8])).toEqual([38, 31, 24, 7]);
    expect(wholePercents([1, 1, 4])).toEqual([17, 17, 66]);
    expect(wholePercents([50.5, 49.5])).toEqual([51, 49]);
  });

  it("gives equal parts equal numbers", () => {
    expect(wholePercents([2, 2, 2])).toEqual([33, 33, 33]);
    expect(wholePercents([33.33333333333333, 33.33333333333334, 33.33333333333333])).toEqual([33, 33, 33]);
    expect(wholePercents([5, 5, 5, 5])).toEqual([25, 25, 25, 25]);
  });

  it("keeps whole percents as they are, even with small computer errors", () => {
    expect(wholePercents([0.29, 0.71])).toEqual([29, 71]);
    expect(wholePercents([0.1 + 0.2, 0.7])).toEqual([30, 70]);
  });

  it("copes with nothing", () => {
    expect(wholePercents([0, 0])).toEqual([0, 0]);
    expect(wholePercents([])).toEqual([]);
    expect(wholePercents([0, 3])).toEqual([0, 100]);
  });
});

describe("partsOf", () => {
  const sum = (parts: number[]) => parts.reduce((total, part) => total + part, 0);

  it("cuts a share into parts that add up to it", () => {
    expect(partsOf(34, [11.99, 10, 6.75, 3.33, 1.67])).toEqual([12, 10, 7, 3, 2]);
    expect(partsOf(15, [9.5, 0, 3, 1.3, 0.8])).toEqual([10, 0, 3, 1, 1]);
  });

  it("still adds up when every part would be rounded the same way", () => {
    expect(sum(partsOf(17, [8.5, 8.5]))).toBe(17);
    expect(sum(partsOf(10, [1.4, 1.4, 1.4, 1.4, 1.4, 1.4, 1.6]))).toBe(10);
  });

  it("has nothing to give without amounts", () => {
    expect(partsOf(34, [0, 0])).toEqual([0, 0]);
    expect(partsOf(0, [3, 4])).toEqual([0, 0]);
  });
});
