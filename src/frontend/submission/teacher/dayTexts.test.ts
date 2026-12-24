import { describe, expect, it } from "vitest";
import type { Timeline } from "@/middle/submission/timeline";
import { datedDays, dayText, rowText, summaryText } from "./dayTexts";

function timeline(dates: string[], daysWorked: number): Timeline {
  return { days: dates.map((day) => ({ day, tracked: true })), daysWorked, rows: [] };
}

describe("summaryText", () => {
  const week = ["2027-01-04", "2027-01-05", "2027-01-06"];

  it.each([
    [timeline(week, 2), "There was work on 2 of 3 days, from Jan 4 to Jan 6."],
    [timeline(week, 0), "Nobody typed in the linked files from Jan 4 to Jan 6."],
    [timeline(["2027-01-04"], 1), "All the work was on Jan 4, the only day of this project."],
    [timeline(["2027-01-04"], 0), "Nobody typed in the linked files on Jan 4, the only day of this project."],
  ])("says on how many days there was work", (days, text) => {
    expect(summaryText(days)).toBe(text);
  });
});

describe("rowText", () => {
  it.each([
    [[null, 300, 0, 1200], 3, "3 days, 1,500 words"],
    [[1, null], 1, "1 day, 1 word"],
    [[null, 0], 1, "1 day, 0 words"],
    [[null, null], 0, "No edits"],
  ])("adds up %j", (words, daysWorked, text) => {
    expect(rowText({ person: null, words, daysWorked })).toBe(text);
  });
});

describe("dayText", () => {
  const day = { day: "2027-01-05", tracked: true };

  it("never calls a day without tracking a day without work", () => {
    expect(dayText(day, null)).toBe("Tue, Jan 5: no edits");
    expect(dayText({ ...day, tracked: false }, null)).toBe("Tue, Jan 5: not tracked");
    expect(dayText({ ...day, tracked: false }, 12)).toBe("Tue, Jan 5: 12 words");
    expect(dayText(day, 0)).toBe("Tue, Jan 5: edits without new words");
  });
});

describe("datedDays", () => {
  it.each([
    [1, [0]],
    [4, [0, 1, 2, 3]],
    [9, [0, 2, 4, 6, 8]],
    [12, [0, 3, 6, 9]],
    [30, [0, 7, 14, 21]],
    [60, [0, 14, 28, 42]],
    [900, [0, 180, 360, 540, 720]],
  ])("picks at most five of %i days, and none that would stick out", (days, places) => {
    expect(datedDays(days)).toEqual(places);
  });
});
