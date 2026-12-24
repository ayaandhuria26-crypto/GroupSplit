import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getFreshAccessToken, GoogleReconnectRequiredError } from "@/backend/google/accessToken";
import { DriveApiError } from "@/backend/google/driveFiles";
import { getTrackedFileInfo, listFileRevisions, readFileText } from "@/backend/google/driveHistory";
import * as store from "@/backend/snapshots/store";
import { removeOldDemos } from "@/middle/demo/cleanUp";
import { runSnapshotJob } from "./runner";

vi.mock("@/backend/google/accessToken", async (original) => ({
  ...(await original<typeof import("@/backend/google/accessToken")>()),
  getFreshAccessToken: vi.fn(),
}));
vi.mock("@/backend/google/driveHistory");
vi.mock("node:timers/promises", () => ({ setTimeout: async () => {} }));
vi.mock("@/backend/snapshots/store");
vi.mock("@/middle/demo/cleanUp");
vi.mock("@/middle/submission/pdfs");

const DOC = "application/vnd.google-apps.document";
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

const item: store.SnapshotItem = {
  id: "item",
  projectId: "project",
  fileId: "file",
  linkedBy: "alice-id",
  lastSuccessAt: new Date().toISOString(),
  fileModifiedAt: "2027-01-10T10:00:00Z",
  contentSha256: sha("old text"),
};

const alicesEdit = { id: "7", modifiedAt: "2027-01-10T10:02:00Z", editorEmail: "alice@school.test" };
const bobsEdit = { id: "8", modifiedAt: "2027-01-10T10:03:10Z", editorEmail: "bob@school.test" };

function claimOnce(claimed: store.SnapshotItem) {
  vi.mocked(store.claimSnapshotItems).mockResolvedValueOnce([claimed]).mockResolvedValue([]);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getFreshAccessToken).mockResolvedValue({ accessToken: "token", expiresAt: new Date() });
  vi.mocked(getTrackedFileInfo).mockResolvedValue({
    title: "Poster",
    mimeType: DOC,
    modifiedAt: "2027-01-10T10:02:00Z",
    trashed: false,
  });
  vi.mocked(readFileText).mockResolvedValue("new text");
  vi.mocked(listFileRevisions).mockResolvedValue([alicesEdit]);
  vi.mocked(store.loadMemberEmails).mockResolvedValue(
    new Map([
      ["alice@school.test", "alice-id"],
      ["bob@school.test", "bob-id"],
    ]),
  );
  vi.mocked(store.loadLatestSnapshotText).mockResolvedValue("old text");
});

describe("runSnapshotJob", () => {
  it("saves a snapshot and credits the editor when the text changed", async () => {
    claimOnce(item);
    expect(await runSnapshotJob()).toMatchObject({ checked: 1, saved: 1 });
    expect(store.recordSnapshotCheck).toHaveBeenCalledWith(
      expect.objectContaining({
        newText: "new text",
        revisionRef: "7",
        pausedFrom: null,
        events: [expect.objectContaining({ userId: "alice-id", type: "edit", size: 3 })],
      }),
    );
  });

  it("doesn't download a file that hasn't changed", async () => {
    claimOnce({ ...item, fileModifiedAt: "2027-01-10T10:02:00.000Z" });
    expect(await runSnapshotJob()).toMatchObject({ unchanged: 1 });
    expect(readFileText).not.toHaveBeenCalled();
  });

  it("stores no second copy when only the formatting changed", async () => {
    vi.mocked(readFileText).mockResolvedValue("old text");
    claimOnce(item);
    expect(await runSnapshotJob()).toMatchObject({ unchanged: 1 });
    expect(store.recordSnapshotCheck).toHaveBeenCalledWith(
      expect.objectContaining({ newText: null, events: [expect.objectContaining({ type: "format_edit", size: 0 })] }),
    );
  });

  // Google's changed time can be over a minute late, but its list of editors isn't.
  it("splits the words with a teammate whose edit isn't in the file's changed time yet", async () => {
    vi.mocked(listFileRevisions).mockResolvedValue([alicesEdit, bobsEdit]);
    claimOnce(item);
    expect(await runSnapshotJob()).toMatchObject({ saved: 1 });
    expect(store.recordSnapshotCheck).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        fileModifiedAt: bobsEdit.modifiedAt,
        events: [
          expect.objectContaining({ userId: "alice-id", type: "edit", size: 2 }),
          expect.objectContaining({ userId: "bob-id", type: "edit", size: 1 }),
        ],
      }),
    );
  });

  it("doesn't read the file again once its changed time catches up", async () => {
    claimOnce({ ...item, fileModifiedAt: bobsEdit.modifiedAt });
    expect(await runSnapshotJob()).toMatchObject({ unchanged: 1 });
    expect(readFileText).not.toHaveBeenCalled();
    expect(store.recordSnapshotCheck).toHaveBeenCalledWith(
      expect.objectContaining({ fileModifiedAt: bobsEdit.modifiedAt, events: [] }),
    );
  });

  it("reads again when someone edits during the check", async () => {
    vi.mocked(listFileRevisions).mockReset().mockResolvedValueOnce([alicesEdit]).mockResolvedValue([alicesEdit, bobsEdit]);
    vi.mocked(readFileText).mockReset().mockResolvedValueOnce("half").mockResolvedValue("new text");
    claimOnce(item);
    expect(await runSnapshotJob()).toMatchObject({ saved: 1 });
    expect(readFileText).toHaveBeenCalledTimes(2);
    expect(store.recordSnapshotCheck).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        newText: "new text",
        fileModifiedAt: bobsEdit.modifiedAt,
        expectedModifiedAt: item.fileModifiedAt,
      }),
    );
  });

  it("stops re-reading a file that never stops changing, and looks at the newest edit again next time", async () => {
    let second = 0;
    vi.mocked(listFileRevisions).mockImplementation(async () => [
      { ...alicesEdit, modifiedAt: `2027-01-10T10:02:0${second++}Z` },
    ]);
    claimOnce(item);
    expect(await runSnapshotJob()).toMatchObject({ saved: 1 });
    expect(readFileText).toHaveBeenCalledTimes(3);
    // The last list went up to second 3, but the words were read after the list from second 2.
    expect(store.recordSnapshotCheck).toHaveBeenCalledWith(
      expect.objectContaining({ fileModifiedAt: "2027-01-10T10:02:02Z" }),
    );
  });

  it("waits for the next check when new words have no editor yet, but not for a new file name", async () => {
    vi.mocked(listFileRevisions).mockResolvedValue([]);
    const modifiedAt = new Date().toISOString();
    vi.mocked(getTrackedFileInfo).mockResolvedValue({ title: "Poster 2", mimeType: DOC, modifiedAt, trashed: false });
    const checkedBefore = { ...item, fileModifiedAt: "2026-01-10T10:00:00Z" };
    claimOnce(checkedBefore);
    await runSnapshotJob();
    expect(store.recordSnapshotCheck).not.toHaveBeenCalled();

    vi.mocked(readFileText).mockResolvedValue("old text");
    claimOnce(checkedBefore);
    await runSnapshotJob();
    expect(store.recordSnapshotCheck).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Poster 2", newText: null, fileModifiedAt: modifiedAt, events: [] }),
    );
  });

  it("marks earlier edits on the first check of a file", async () => {
    claimOnce({ ...item, lastSuccessAt: null, fileModifiedAt: null, contentSha256: null });
    expect(await runSnapshotJob()).toMatchObject({ saved: 1 });
    expect(store.recordSnapshotCheck).toHaveBeenCalledWith(
      expect.objectContaining({ events: [expect.objectContaining({ type: "before_tracking" })] }),
    );
  });

  it("opens a gap when Google access has ended or the file is gone", async () => {
    vi.mocked(getFreshAccessToken).mockRejectedValueOnce(new GoogleReconnectRequiredError("invalid_grant"));
    claimOnce(item);
    expect(await runSnapshotJob()).toMatchObject({ untracked: 1 });
    expect(store.recordTrackingFailure).toHaveBeenLastCalledWith("item", "google_disconnected");

    vi.mocked(getTrackedFileInfo).mockRejectedValueOnce(new DriveApiError("gone", 404));
    claimOnce(item);
    await runSnapshotJob();
    expect(store.recordTrackingFailure).toHaveBeenLastCalledWith("item", "file_unavailable");
  });

  it("retries temporary errors later without opening a gap", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getTrackedFileInfo).mockRejectedValueOnce(new DriveApiError("busy", 503));
    claimOnce(item);
    expect(await runSnapshotJob()).toMatchObject({ failed: 1 });
    expect(store.recordTrackingFailure).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it("deletes old demos last, and still succeeds when that goes wrong", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(removeOldDemos).mockRejectedValue(new Error("the database is asleep"));
    claimOnce(item);
    expect(await runSnapshotJob()).toMatchObject({ checked: 1, saved: 1 });
    expect(removeOldDemos).toHaveBeenCalledOnce();
    expect(removeOldDemos).toHaveBeenCalledAfter(vi.mocked(store.deleteExpiredCopies));
    expect(log).toHaveBeenCalledWith("Old demos could not be deleted:", "the database is asleep");
    log.mockRestore();
  });

  it("leaves old demos for the next run when checking the files took long", async () => {
    const clock = vi.spyOn(Date, "now").mockReturnValueOnce(0).mockReturnValue(40_000);
    await runSnapshotJob();
    expect(store.deleteExpiredCopies).toHaveBeenCalledOnce();
    expect(removeOldDemos).not.toHaveBeenCalled();
    clock.mockRestore();
  });
});
