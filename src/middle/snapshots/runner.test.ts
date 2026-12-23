import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getFreshAccessToken, GoogleReconnectRequiredError } from "@/backend/google/accessToken";
import { DriveApiError } from "@/backend/google/driveFiles";
import { exportFileText, getTrackedFileInfo, listFileRevisions } from "@/backend/google/driveHistory";
import * as store from "@/backend/snapshots/store";
import { runSnapshotJob } from "./runner";

vi.mock("@/backend/google/accessToken", async (original) => ({
  ...(await original<typeof import("@/backend/google/accessToken")>()),
  getFreshAccessToken: vi.fn(),
}));
vi.mock("@/backend/google/driveHistory");
vi.mock("@/backend/snapshots/store");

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

function claimOnce(claimed: store.SnapshotItem) {
  vi.mocked(store.claimSnapshotItems).mockResolvedValueOnce([claimed]).mockResolvedValue([]);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getFreshAccessToken).mockResolvedValue({ accessToken: "token", expiresAt: new Date() });
  vi.mocked(getTrackedFileInfo).mockResolvedValue({
    title: "Poster",
    modifiedAt: "2027-01-10T10:02:00Z",
    trashed: false,
  });
  vi.mocked(exportFileText).mockResolvedValue("new text");
  vi.mocked(listFileRevisions).mockResolvedValue([
    { id: "7", modifiedAt: "2027-01-10T10:02:00Z", editorEmail: "alice@school.test" },
  ]);
  vi.mocked(store.loadMemberEmails).mockResolvedValue(new Map([["alice@school.test", "alice-id"]]));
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
    expect(exportFileText).not.toHaveBeenCalled();
  });

  it("stores no second copy when only the formatting changed", async () => {
    vi.mocked(exportFileText).mockResolvedValue("old text");
    claimOnce(item);
    expect(await runSnapshotJob()).toMatchObject({ unchanged: 1 });
    expect(store.recordSnapshotCheck).toHaveBeenCalledWith(
      expect.objectContaining({ newText: null, events: [expect.objectContaining({ type: "format_edit", size: 0 })] }),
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
});
