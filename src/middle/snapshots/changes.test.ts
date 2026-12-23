import { describe, expect, it } from "vitest";
import { changedLength, editEvents, eventsBeforeTracking, gapReasonForDriveError, pausedSince } from "./changes";

const members = new Map([
  ["alice@school.test", "alice-id"],
  ["bob@school.test", "bob-id"],
]);

const revision = (id: string, modifiedAt: string, editorEmail: string | null) => ({ id, modifiedAt, editorEmail });

describe("changedLength", () => {
  it("counts only the part that differs", () => {
    expect(changedLength("same", "same")).toBe(0);
    expect(changedLength("", "hello")).toBe(5);
    expect(changedLength("hello world", "hello big world")).toBe(4);
    expect(changedLength("the red car", "the blue car")).toBe(4);
    expect(changedLength("remove this please", "remove please")).toBe(5);
  });

  it("doesn't count repeated letters twice", () => {
    expect(changedLength("aaa", "aaaa")).toBe(1);
  });
});

describe("editEvents", () => {
  const base = {
    since: "2027-01-10T10:00:00Z",
    fileModifiedAt: "2027-01-10T10:02:00Z",
    members,
    size: 101,
    textChanged: true,
  };

  it("credits the only editor and ignores revisions already seen", () => {
    const events = editEvents({
      ...base,
      revisions: [
        revision("1", "2027-01-10T10:00:00Z", "bob@school.test"),
        revision("2", "2027-01-10T10:01:00Z", "alice@school.test"),
        revision("3", "2027-01-10T10:02:00Z", "alice@school.test"),
      ],
    });
    expect(events).toEqual([
      { userId: "alice-id", email: null, type: "edit", occurredAt: "2027-01-10T10:02:00Z", size: 101 },
    ]);
  });

  it("splits a shared window evenly without losing a character", () => {
    const events = editEvents({
      ...base,
      revisions: [
        revision("2", "2027-01-10T10:01:00Z", "alice@school.test"),
        revision("3", "2027-01-10T10:02:00Z", "bob@school.test"),
      ],
    });
    expect(events.map((event) => event.size)).toEqual([51, 50]);
  });

  it("keeps the email of someone outside the project", () => {
    const [event] = editEvents({ ...base, revisions: [revision("2", "2027-01-10T10:01:00Z", "mom@home.test")] });
    expect(event).toMatchObject({ userId: null, email: "mom@home.test" });
  });

  it("records an unknown editor when no revision is listed yet", () => {
    expect(editEvents({ ...base, revisions: [] })).toEqual([
      { userId: null, email: null, type: "edit", occurredAt: base.fileModifiedAt, size: 101 },
    ]);
  });
});

describe("eventsBeforeTracking", () => {
  it("records who and when but no size", () => {
    expect(eventsBeforeTracking([revision("1", "2027-01-01T10:00:00Z", "bob@school.test")], members)).toEqual([
      { userId: "bob-id", email: null, type: "before_tracking", occurredAt: "2027-01-01T10:00:00Z", size: 0 },
    ]);
  });
});

describe("pausedSince", () => {
  const now = new Date("2027-01-10T12:00:00Z");
  it("reports only long pauses", () => {
    expect(pausedSince("2027-01-10T11:50:00Z", now)).toBeNull();
    expect(pausedSince("2027-01-10T09:00:00Z", now)).toBe("2027-01-10T09:00:00Z");
    expect(pausedSince(null, now)).toBeNull();
  });
});

describe("gapReasonForDriveError", () => {
  it("separates lost access from temporary problems", () => {
    expect(gapReasonForDriveError(401, undefined)).toBe("google_disconnected");
    expect(gapReasonForDriveError(404, "notFound")).toBe("file_unavailable");
    expect(gapReasonForDriveError(403, "insufficientFilePermissions")).toBe("file_unavailable");
    expect(gapReasonForDriveError(403, "exportSizeLimitExceeded")).toBe("file_too_large");
    expect(gapReasonForDriveError(403, "userRateLimitExceeded")).toBeNull();
    expect(gapReasonForDriveError(429, undefined)).toBeNull();
    expect(gapReasonForDriveError(503, undefined)).toBeNull();
  });
});
