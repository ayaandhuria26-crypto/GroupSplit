import { describe, expect, it } from "vitest";
import { datesBetween, endOfSchoolDay, schoolDay } from "./schoolDay";

describe("schoolDay", () => {
  it("keeps the local date after UTC has moved to the next day", () => {
    expect(schoolDay(new Date("2027-01-11T03:00:00Z"))).toBe("2027-01-10");
  });

  it("changes at midnight in winter and summer time", () => {
    expect(schoolDay(new Date("2027-01-11T05:00:00Z"))).toBe("2027-01-11");
    expect(schoolDay(new Date("2027-07-11T03:59:59Z"))).toBe("2027-07-10");
    expect(schoolDay(new Date("2027-07-11T04:00:00Z"))).toBe("2027-07-11");
  });
});

describe("endOfSchoolDay", () => {
  it.each([
    ["winter", "2027-02-21", "2027-02-22T05:00:00.000Z"],
    ["summer", "2027-07-10", "2027-07-11T04:00:00.000Z"],
    ["the last day of a year", "2026-12-31", "2027-01-01T05:00:00.000Z"],
    // The clocks change at 2 in the morning, so these two days are 23 and 25 hours long.
    ["the day the clocks go forward", "2027-03-14", "2027-03-15T04:00:00.000Z"],
    ["the day the clocks go back", "2027-11-07", "2027-11-08T05:00:00.000Z"],
  ])("ends at midnight in %s", (_, day, end) => {
    const moment = endOfSchoolDay(day);
    expect(moment.toISOString()).toBe(end);
    expect(schoolDay(moment)).not.toBe(day);
    expect(schoolDay(new Date(moment.getTime() - 1))).toBe(day);
  });
});

describe("datesBetween", () => {
  it("lists every date once, also over the end of a month and the clock change", () => {
    expect(datesBetween("2027-02-27", "2027-03-02")).toEqual(["2027-02-27", "2027-02-28", "2027-03-01", "2027-03-02"]);
    expect(datesBetween("2027-03-13", "2027-03-15")).toEqual(["2027-03-13", "2027-03-14", "2027-03-15"]);
  });

  it("gives one date for a project that started today", () => {
    expect(datesBetween("2027-01-10", "2027-01-10")).toEqual(["2027-01-10"]);
  });
});
