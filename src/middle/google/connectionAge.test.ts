import { afterEach, describe, expect, it, vi } from "vitest";
import { connectionEndInWords, connectionHealth } from "./connectionAge";

afterEach(() => vi.unstubAllEnvs());

const connected = new Date("2027-01-04T15:00:00Z"); // Monday, 10:00 AM in Virginia

function after(time: { days: number; ms?: number }, from: Date = connected): Date {
  return new Date(from.getTime() + time.days * 24 * 60 * 60 * 1000 + (time.ms ?? 0));
}

describe("connectionHealth", () => {
  it("runs out exactly 7 days after connecting", () => {
    expect(connectionHealth(connected, after({ days: 7, ms: -1 }))).toBe("expiring");
    expect(connectionHealth(connected, after({ days: 7 }))).toBe("expired");
  });

  it("starts reminding exactly 2 days before", () => {
    expect(connectionHealth(connected, after({ days: 5, ms: -1 }))).toBe("ok");
    expect(connectionHealth(connected, after({ days: 5 }))).toBe("expiring");
  });

  it("is fine right after connecting", () => {
    expect(connectionHealth(connected, connected)).toBe("ok");
  });

  it("never runs out once the app is published at Google", () => {
    vi.stubEnv("GOOGLE_PUBLISHED", "yes");
    expect(connectionHealth(connected, after({ days: 100 }))).toBe("ok");
    vi.stubEnv("GOOGLE_PUBLISHED", "no");
    expect(connectionHealth(connected, after({ days: 100 }))).toBe("expired");
  });
});

describe("connectionEndInWords", () => {
  it("names the day, and adds the time when it's close", () => {
    expect(connectionEndInWords(connected, connected)).toBe("Monday, Jan 11");
    expect(connectionEndInWords(connected, after({ days: 6 }))).toBe("tomorrow at 10:00 AM");
    expect(connectionEndInWords(connected, after({ days: 7, ms: -60_000 }))).toBe("today at 10:00 AM");
  });

  it("still names the day once it has passed", () => {
    expect(connectionEndInWords(connected, after({ days: 9 }))).toBe("Monday, Jan 11");
  });

  it("lands a day earlier when the clocks go back during the week", () => {
    // Saturday, Oct 31 at 12:30 AM. Seven days of hours end Friday at 11:30 PM.
    const beforeTheChange = new Date("2026-10-31T04:30:00Z");
    expect(connectionEndInWords(beforeTheChange, beforeTheChange)).toBe("Friday, Nov 6");
  });

  it("lands a day later when the clocks go forward during the week", () => {
    // Wednesday, Mar 10 at 11:30 PM. Seven days of hours end Thursday at 12:30 AM.
    const beforeTheChange = new Date("2027-03-11T04:30:00Z");
    expect(connectionEndInWords(beforeTheChange, beforeTheChange)).toBe("Thursday, Mar 18");
  });

  it("knows what tomorrow is on the 25-hour day", () => {
    // Runs out Monday, Nov 2 at 9:00 AM. It's Sunday, Nov 1, just after midnight.
    const connectedMonday = new Date("2026-10-26T14:00:00Z");
    expect(connectionEndInWords(connectedMonday, new Date("2026-11-01T04:10:00Z"))).toBe("tomorrow at 9:00 AM");
  });
});
