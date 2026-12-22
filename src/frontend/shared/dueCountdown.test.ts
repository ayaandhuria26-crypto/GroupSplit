import { describe, expect, it } from "vitest";
import { daysUntil, dueCountdown, todayIsoDate } from "./dueCountdown";

describe("dueCountdown", () => {
  const today = "2027-01-10";

  it("counts days ahead", () => {
    expect(dueCountdown("2027-01-15", today)).toEqual({ text: "Due in 5 days", tone: "later" });
  });

  it("marks the next few days as soon", () => {
    expect(dueCountdown("2027-01-13", today)).toEqual({ text: "Due in 3 days", tone: "soon" });
    expect(dueCountdown("2027-01-11", today)).toEqual({ text: "Due tomorrow", tone: "soon" });
  });

  it("says today", () => {
    expect(dueCountdown("2027-01-10", today)).toEqual({ text: "Due today", tone: "today" });
  });

  it("counts days overdue", () => {
    expect(dueCountdown("2027-01-09", today)).toEqual({ text: "1 day overdue", tone: "overdue" });
    expect(dueCountdown("2027-01-01", today)).toEqual({ text: "9 days overdue", tone: "overdue" });
  });
});

describe("daysUntil", () => {
  it("works across months, years and leap days", () => {
    expect(daysUntil("2027-02-01", "2027-01-31")).toBe(1);
    expect(daysUntil("2027-01-01", "2026-12-31")).toBe(1);
    expect(daysUntil("2028-03-01", "2028-02-28")).toBe(2);
  });
});

describe("todayIsoDate", () => {
  it("keeps the Eastern date after UTC has moved to the next day", () => {
    expect(todayIsoDate(new Date("2027-01-11T03:00:00Z"))).toBe("2027-01-10");
  });

  it("changes at midnight Eastern, in winter and summer time", () => {
    expect(todayIsoDate(new Date("2027-01-11T05:00:00Z"))).toBe("2027-01-11");
    expect(todayIsoDate(new Date("2027-07-11T03:59:00Z"))).toBe("2027-07-10");
    expect(todayIsoDate(new Date("2027-07-11T04:00:00Z"))).toBe("2027-07-11");
  });
});
