import { describe, expect, it } from "vitest";
import { fileStatus, gapText, trackingStatus, trackingSummary, type FileStatus, type Linker } from "./tracking";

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

describe("fileStatus", () => {
  const maya: Linker = { who: "teammate", name: "Maya" };
  const file = {
    isDemo: false,
    linkedAt: "2027-01-02T12:00:00Z",
    linkedBy: "maya-id",
    linker: maya,
    lastCheckedAt: "2027-01-10T11:58:00Z",
    openGap: null,
  };
  const gap = (reason: string) => ({ from: "2027-01-09T20:15:00Z", reason, userId: "maya-id" });

  it("says a file is tracked and when it was checked", () => {
    expect(fileStatus(file, now)).toEqual({
      tone: "ok",
      text: "Tracked. Last checked 2 minutes ago.",
      advice: null,
      reconnect: false,
    });
  });

  it("follows a new file from its first copy to a delay", () => {
    const linked = (linkedAt: string) => fileStatus({ ...file, linkedAt, lastCheckedAt: null }, now);
    expect(linked("2027-01-10T11:59:50Z")).toMatchObject({ tone: "waiting", text: "Saving the first copy…", advice: null });
    expect(linked("2027-01-10T11:59:00Z")).toMatchObject({ tone: "waiting", text: "The first copy isn’t saved yet." });
  });

  it("owns up when checks are late, instead of calling the file tracked", () => {
    const status = fileStatus({ ...file, lastCheckedAt: "2027-01-10T11:30:00Z" }, now);
    expect(status).toMatchObject({ tone: "late", text: "Last checked 30 minutes ago.", reconnect: false });
    expect(status.advice).toContain("on our side");
  });

  it("doesn’t call the made-up files of a demo late", () => {
    const status = fileStatus({ ...file, isDemo: true, lastCheckedAt: "2027-01-09T11:30:00Z" }, now);
    expect(status).toEqual({ tone: "demo", text: "Made up for this demo.", advice: null, reconnect: false });
  });

  it("says who has to reconnect", () => {
    const broken = { ...file, openGap: gap("google_disconnected") };
    expect(fileStatus(broken, now)).toMatchObject({
      tone: "problem",
      text: "Not tracked since Jan 9, 3:15 PM.",
      advice: "Maya needs to reconnect Google Drive. Or, if you can edit this file, link it again yourself.",
      reconnect: false,
    });
    expect(fileStatus({ ...broken, linker: { who: "viewer" } }, now)).toMatchObject({
      advice: "Your Google Drive connection ended.",
      reconnect: true,
    });
    expect(fileStatus({ ...broken, linker: { who: "former member" } }, now).advice).toContain("Anyone who can edit it");
  });

  it("offers no reconnect when that wouldn't help", () => {
    const mine = (reason: string) => fileStatus({ ...file, linker: { who: "viewer" }, openGap: gap(reason) }, now);
    expect(mine("file_unavailable")).toMatchObject({ tone: "problem", reconnect: false });
    expect(mine("file_too_large")).toMatchObject({ tone: "problem", reconnect: false });
    expect(mine("something_new").advice).toBe("GroupSplit keeps trying.");
  });

  it("waits, rather than showing a problem, once someone else links the file again", () => {
    const takenOver = { ...file, linkedBy: "sam-id", linker: { who: "viewer" } as const, openGap: gap("google_disconnected") };
    expect(fileStatus(takenOver, now)).toMatchObject({ tone: "waiting", text: "Linked again. Waiting for the next check." });
  });
});

describe("gapText", () => {
  it("gives the times and the reason", () => {
    const past = { from: "2027-01-09T20:15:00Z", to: "2027-01-09T22:00:00Z", reason: "checks_paused" };
    expect(gapText(past)).toBe("Jan 9, 3:15 PM to Jan 9, 5:00 PM: GroupSplit wasn’t running");
  });

  it("has no end while the gap is still open", () => {
    const open = { from: "2027-01-09T20:15:00Z", to: null, reason: "google_disconnected" };
    expect(gapText(open)).toBe("Since Jan 9, 3:15 PM: Google Drive was disconnected");
  });
});

describe("trackingSummary", () => {
  const withTones = (...tones: FileStatus["tone"][]) =>
    trackingSummary(tones.map((tone) => ({ tone, text: "", advice: null, reconnect: false })));

  it("says when everything is tracked", () => {
    expect(withTones("ok", "ok")).toBe("All of them are tracked.");
  });

  it("talks about a single file without counting", () => {
    expect(withTones("ok")).toBe("It’s tracked.");
    expect(withTones("problem")).toBe("It isn’t tracked right now.");
    expect(withTones("waiting")).toBe("It’s waiting to be checked.");
  });

  it("counts the files that aren’t", () => {
    expect(withTones("problem", "ok")).toBe("1 isn’t tracked right now.");
    expect(withTones("problem", "waiting", "problem", "ok")).toBe(
      "2 aren’t tracked right now. 1 is waiting to be checked.",
    );
  });

  it("doesn’t claim files are tracked while checks are late", () => {
    expect(withTones("late", "ok")).toBe("Checks are running late.");
  });

  it("says why nothing is checked in a demo", () => {
    expect(withTones("demo", "demo")).toBe("This is a demo, so there are no new edits to check.");
  });
});
