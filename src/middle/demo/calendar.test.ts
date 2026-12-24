import { describe, expect, it } from "vitest";
import { calendar, LAST_DAY } from "./calendar";

const at = (moment: string) => calendar(new Date(moment));

describe("calendar", () => {
  // The first and last school day of the story before today, and the first one after it.
  it.each([
    ["Wednesday", "2027-02-24", ["2027-02-11", "2027-02-23", "2027-02-25"]],
    ["Monday", "2027-02-22", ["2027-02-09", "2027-02-19", "2027-02-23"]],
    ["Friday", "2027-02-26", ["2027-02-15", "2027-02-25", "2027-03-01"]],
    ["Saturday", "2027-02-27", ["2027-02-16", "2027-02-26", "2027-03-01"]],
    ["Sunday", "2027-02-28", ["2027-02-16", "2027-02-26", "2027-03-01"]],
    ["day in a new year", "2027-01-04", ["2026-12-22", "2027-01-01", "2027-01-05"]],
  ])("counts school days around a %s", (_, today, dates) => {
    const { date } = at(`${today}T17:00:00Z`);
    expect([date(1), date(LAST_DAY), date(LAST_DAY + 1)]).toEqual(dates);
  });

  it("goes by the day in Virginia, not on the server", () => {
    // Ten in the evening on February 23.
    expect(at("2027-02-24T03:00:00Z").date(LAST_DAY)).toBe("2027-02-22");
    expect(at("2027-02-24T05:00:00Z").date(LAST_DAY)).toBe("2027-02-23");
  });

  it("knows what time it was in New York, also when the clocks change in between", () => {
    // The clocks went forward on March 14.
    const { date, moment } = at("2027-03-17T17:00:00Z");
    expect(date(7)).toBe("2027-03-12");
    expect(moment(7, "15:30").toISOString()).toBe("2027-03-12T20:30:00.000Z");
    expect(date(8)).toBe("2027-03-15");
    expect(moment(8, "15:30").toISOString()).toBe("2027-03-15T19:30:00.000Z");
    expect(moment(8, "00:05").toISOString()).toBe("2027-03-15T04:05:00.000Z");
  });
});
