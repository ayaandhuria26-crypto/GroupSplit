import { describe, expect, it } from "vitest";
import { schoolDay } from "./schoolDay";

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
