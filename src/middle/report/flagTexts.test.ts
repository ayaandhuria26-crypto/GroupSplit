import { describe, expect, it } from "vitest";
import { flagView, isAboutRatings } from "./flagTexts";
import type { Flag } from "./types";

const names = { person: (id: string) => ({ leo: "Leo", sam: "Sam" })[id] ?? "?", file: () => "History essay" };
const text = (flag: Flag) => flagView(flag, names).text;

describe("flagView", () => {
  it("says what happened, when, and why it can be innocent", () => {
    const blocks = [
      { file: "essay", day: "2027-01-05", words: 340 },
      { file: "essay", day: "2027-01-09", words: 120 },
    ];
    expect(text({ member: "maya", type: "big_block", evidence: { blocks } })).toBe(
      "340 words in “History essay” on Jan 5 and 120 words in “History essay” on Jan 9, faster than people type. " +
        "It may have been typed offline or in another file first.",
    );
  });

  it("gives the day in school time, and never the time of day", () => {
    expect(text({ member: "maya", type: "last_day", evidence: { first: "2027-01-15T01:10:00.000Z" } })).toBe(
      "The first edit or finished task was on Jan 14.",
    );
  });

  it("names the teammates it is about", () => {
    expect(text({ member: "maya", type: "deleted_others", evidence: { whose: { leo: 120, sam: 1 } } })).toBe(
      "120 words by Leo and 1 word by Sam. They weren’t put back.",
    );
    expect(text({ member: "maya", type: "rated_each_other", evidence: { with: "leo" } })).toContain("back and forth with Leo");
  });

  it("knows which ones are about ratings", () => {
    expect(isAboutRatings({ member: "maya", type: "odd_rater", evidence: { points: 40 } })).toBe(true);
    expect(isAboutRatings({ member: "maya", type: "ratings_differ", evidence: { ratings: 40, work: 20 } })).toBe(true);
    expect(isAboutRatings({ member: "maya", type: "tiny_edits", evidence: { tiny: 30, edits: 31 } })).toBe(false);
  });
});
