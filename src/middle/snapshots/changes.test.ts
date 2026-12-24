import { describe, expect, it } from "vitest";
import { changedLength, editEvents, editorsNotListedYet, eventsBeforeTracking, gapReasonForDriveError, pausedSince } from "./changes";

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

  it("counts an editor whose edit is newer than the file's own changed time", () => {
    const events = editEvents({
      ...base,
      revisions: [
        revision("2", "2027-01-10T10:02:00Z", "alice@school.test"),
        revision("3", "2027-01-10T10:03:10Z", "bob@school.test"),
      ],
    });
    expect(events).toEqual([
      expect.objectContaining({ userId: "alice-id", size: 51 }),
      expect.objectContaining({ userId: "bob-id", size: 50 }),
    ]);
  });

  it("records nothing when only the file's name changed", () => {
    expect(editEvents({ ...base, revisions: [], size: 0, textChanged: false })).toEqual([]);
  });

  it("records an unknown editor when nobody is listed for new words", () => {
    expect(editEvents({ ...base, revisions: [] })).toEqual([
      { userId: null, email: null, type: "edit", occurredAt: base.fileModifiedAt, size: 101 },
    ]);
  });
});

describe("editorsNotListedYet", () => {
  const since = "2027-01-10T10:00:00Z";
  const modified = "2027-01-10T10:02:00Z";
  const soon = new Date("2027-01-10T10:03:00Z");

  it("waits a few minutes for Google to list the editor, then gives up", () => {
    expect(editorsNotListedYet([], since, modified, soon)).toBe(true);
    expect(editorsNotListedYet([], since, modified, new Date("2027-01-10T10:13:00Z"))).toBe(false);
  });

  it("doesn't wait when the editor is listed", () => {
    expect(editorsNotListedYet([revision("2", modified, "bob@school.test")], since, modified, soon)).toBe(false);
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
