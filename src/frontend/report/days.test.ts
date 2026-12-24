import { describe, expect, it } from "vitest";
import { dayColumns, dayText, daysText } from "./days";

describe("dayColumns", () => {
  it("has a column for every day, and tells no edits apart from no new words", () => {
    const days = [
      { day: "2027-01-05", words: 0 },
      { day: "2027-01-07", words: 120 },
    ];
    expect(dayColumns(days, "2027-01-04", "2027-01-07")).toEqual([
      { day: "2027-01-04", words: null },
      { day: "2027-01-05", words: 0 },
      { day: "2027-01-06", words: null },
      { day: "2027-01-07", words: 120 },
    ]);
  });

  it("has one column on the first day of a project", () => {
    expect(dayColumns([], "2027-01-04", "2027-01-04")).toEqual([{ day: "2027-01-04", words: null }]);
  });
});

describe("dayText", () => {
  it("keeps the date, wherever the server is", () => {
    expect(dayText("2027-01-05")).toBe("Jan 5");
    expect(dayText("2026-12-31")).toBe("Dec 31");
  });
});

describe("daysText", () => {
  it("says it when somebody changed nothing", () => {
    expect(daysText([])).toBe("You haven’t changed anything in the linked files.");
  });

  it("names the only day, or how many there were and the best one", () => {
    expect(daysText([{ day: "2027-01-05", words: 1 }])).toBe("You worked in the linked files on Jan 5: 1 word.");
    const days = [
      { day: "2027-01-05", words: 40 },
      { day: "2027-01-06", words: 1200 },
      { day: "2027-01-09", words: 0 },
    ];
    expect(daysText(days)).toBe("You worked in the linked files on 3 days. The most was on Jan 6: 1,200 words.");
  });
});
