import { describe, expect, it } from "vitest";
import { byDay, dayIn, dayLabel, isSameTurn } from "./days";

const NEW_YORK = "America/New_York";
const BERLIN = "Europe/Berlin";

describe("byDay", () => {
  const late = { id: "a", sentAt: "2026-12-24T03:30:00Z" };
  const next = { id: "b", sentAt: "2026-12-24T15:00:00Z" };

  it("puts messages under the day it was where the reader is", () => {
    // 3:30 at night in London is still the evening before in New York.
    expect(byDay([late, next], NEW_YORK)).toEqual([
      { day: "2026-12-23", messages: [late] },
      { day: "2026-12-24", messages: [next] },
    ]);
    expect(byDay([late, next], BERLIN)).toEqual([{ day: "2026-12-24", messages: [late, next] }]);
  });

  it("has no days without messages", () => {
    expect(byDay([], NEW_YORK)).toEqual([]);
  });
});

describe("dayIn", () => {
  it("writes the day the way the database does", () => {
    expect(dayIn(NEW_YORK, new Date("2026-01-05T17:00:00Z"))).toBe("2026-01-05");
  });
});

describe("dayLabel", () => {
  it.each([
    ["2026-12-24", "Today"],
    ["2026-12-23", "Yesterday"],
    ["2026-12-22", "Tuesday, Dec 22"],
    ["2025-12-22", "Dec 22, 2025"],
  ])("%s", (day, label) => {
    expect(dayLabel(day, "2026-12-24")).toBe(label);
  });

  it("knows yesterday across a new year", () => {
    expect(dayLabel("2026-12-31", "2027-01-01")).toBe("Yesterday");
  });
});

describe("isSameTurn", () => {
  const first = { name: "Leo Kim", index: 1, sentAt: "2026-12-24T15:00:00Z" };

  it("joins messages that one person wrote shortly after each other", () => {
    expect(isSameTurn({ ...first, sentAt: "2026-12-24T15:04:00Z" }, first)).toBe(true);
  });

  it("starts again after a while, for someone else, and at the top", () => {
    expect(isSameTurn({ ...first, sentAt: "2026-12-24T15:05:00Z" }, first)).toBe(false);
    expect(isSameTurn({ ...first, name: "Sam Okafor", index: 2 }, first)).toBe(false);
    expect(isSameTurn(first, undefined)).toBe(false);
  });
});
