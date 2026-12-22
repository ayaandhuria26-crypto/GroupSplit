import { describe, expect, it } from "vitest";
import { sumPoints, summarizeAgreement } from "./agreement";

const alice = { userId: "a", name: "Alice" };
const bob = { userId: "b", name: "Bob" };
const carol = { userId: "c", name: "Carol" };

describe("summarizeAgreement", () => {
  it("counts who agreed and names who is missing", () => {
    expect(summarizeAgreement(["a", "b"], [alice, bob, carol], "a")).toEqual({
      agreedCount: 2,
      total: 3,
      everyone: false,
      missing: ["Carol"],
      viewerAgreed: true,
    });
  });

  it("reports everyone once all joined members agreed", () => {
    const summary = summarizeAgreement(["b", "a"], [alice, bob], "c");
    expect(summary.everyone).toBe(true);
    expect(summary.missing).toEqual([]);
    expect(summary.viewerAgreed).toBe(false);
  });

  it("ignores agreement from people who are no longer members", () => {
    const summary = summarizeAgreement(["a", "gone"], [alice, bob], "a");
    expect(summary.agreedCount).toBe(1);
    expect(summary.everyone).toBe(false);
  });

  it("never says everyone agreed when there are no members", () => {
    expect(summarizeAgreement([], [], "a").everyone).toBe(false);
  });
});

describe("sumPoints", () => {
  it("uses S=1, M=2, L=3", () => {
    expect(sumPoints([{ size: "S" }, { size: "M" }, { size: "L" }, { size: "L" }])).toBe(9);
    expect(sumPoints([])).toBe(0);
  });
});
