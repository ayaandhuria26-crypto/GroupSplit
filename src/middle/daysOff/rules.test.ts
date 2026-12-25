import { describe, expect, it } from "vitest";
import { BAD_DAYS, daysAway, TOO_MANY_DAYS } from "./rules";
import { daysOffView } from "./view";

describe("daysAway", () => {
  it("is one day, or all days up to the last one", () => {
    expect(daysAway("2027-01-30", "")).toEqual(["2027-01-30"]);
    expect(daysAway("2027-01-30", "2027-02-01")).toEqual(["2027-01-30", "2027-01-31", "2027-02-01"]);
  });

  it("refuses what makes no sense", () => {
    expect(daysAway("", "")).toBe(BAD_DAYS);
    expect(daysAway("2027-02-30", "")).toBe(BAD_DAYS);
    expect(daysAway("2027-02-02", "2027-02-01")).toBe(BAD_DAYS);
    expect(daysAway("2027-01-01", "2027-01-15")).toBe(TOO_MANY_DAYS);
    expect(daysAway("2027-01-01", "2027-01-14")).toHaveLength(14);
  });
});

describe("daysOffView", () => {
  it("puts what waits for the teacher first", () => {
    const day = (id: string, userId: string, isConfirmed: boolean) => ({ id, userId, day: "2027-01-05", reason: null, isConfirmed });
    const views = daysOffView([day("a", "leo", true), day("b", "gone", false)], [{ userId: "leo", name: "Leo" }]);
    expect(views.map(({ id, name, index }) => [id, name, index])).toEqual([
      ["b", "Former member", -1],
      ["a", "Leo", 0],
    ]);
  });
});
