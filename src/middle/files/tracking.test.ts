import { describe, expect, it } from "vitest";
import { connectionHealth } from "@/middle/google/connectionAge";
import { trackingStatus } from "./tracking";

const now = new Date("2027-01-10T12:00:00Z");

describe("trackingStatus", () => {
  it("shows when the file was last checked", () => {
    expect(trackingStatus(null, null, now).tone).toBe("waiting");
    expect(trackingStatus("2027-01-10T11:59:40Z", null, now).text).toBe("Last checked just now.");
    expect(trackingStatus("2027-01-10T11:58:00Z", null, now).text).toBe("Last checked 2 minutes ago.");
    expect(trackingStatus("2027-01-09T11:00:00Z", null, now).text).toBe("Last checked 1 day ago.");
  });

  it("puts an open gap first", () => {
    const status = trackingStatus("2027-01-10T11:58:00Z", "google_disconnected", now);
    expect(status.tone).toBe("problem");
    expect(status.text).toContain("Not tracked");
  });
});

describe("connectionHealth", () => {
  it("reminds two days before the 7-day limit", () => {
    expect(connectionHealth(new Date("2027-01-08T12:00:00Z"), now)).toBe("ok");
    expect(connectionHealth(new Date("2027-01-05T12:00:00Z"), now)).toBe("expiring");
    expect(connectionHealth(new Date("2027-01-03T12:00:00Z"), now)).toBe("expired");
  });
});
