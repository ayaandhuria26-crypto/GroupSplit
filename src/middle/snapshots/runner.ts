import "server-only";
import { createHash } from "node:crypto";
import {
  getFreshAccessToken,
  GoogleNotConnectedError,
  GoogleReconnectRequiredError,
} from "@/backend/google/accessToken";
import { DriveApiError } from "@/backend/google/driveFiles";
import { exportFileText, getTrackedFileInfo, listFileRevisions } from "@/backend/google/driveHistory";
import {
  claimSnapshotItems,
  deleteExpiredSnapshots,
  loadLatestSnapshotText,
  loadMemberEmails,
  recordSnapshotCheck,
  recordTrackingFailure,
  type SnapshotItem,
} from "@/backend/snapshots/store";
import {
  changedLength,
  editEvents,
  eventsBeforeTracking,
  gapReasonForDriveError,
  pausedSince,
  type GapReason,
} from "./changes";

const BATCH_SIZE = 5;
const MAX_ITEMS_PER_RUN = 40;
// A little under the 2-minute schedule, so a slightly early run still counts.
const MIN_AGE_SECONDS = 100;
// Stop claiming new files before the host's 60-second limit.
const TIME_BUDGET_MS = 35_000;

export type SnapshotRunSummary = {
  checked: number;
  saved: number;
  unchanged: number;
  untracked: number;
  failed: number;
};

type Outcome = "saved" | "unchanged" | "untracked";

export async function runSnapshotJob(): Promise<SnapshotRunSummary> {
  const startedAt = Date.now();
  const summary: SnapshotRunSummary = { checked: 0, saved: 0, unchanged: 0, untracked: 0, failed: 0 };

  while (summary.checked < MAX_ITEMS_PER_RUN && Date.now() - startedAt < TIME_BUDGET_MS) {
    const items = await claimSnapshotItems(BATCH_SIZE, MIN_AGE_SECONDS);
    if (items.length === 0) break;

    const results = await Promise.allSettled(items.map(checkItem));
    results.forEach((result, index) => {
      summary.checked++;
      if (result.status === "fulfilled") {
        summary[result.value]++;
        return;
      }
      summary.failed++;
      const { reason } = result;
      console.error(`Snapshot check failed for ${items[index].id}:`, reason instanceof Error ? reason.message : reason);
    });
  }

  await deleteExpiredSnapshots(new Date());
  return summary;
}

async function checkItem(item: SnapshotItem): Promise<Outcome> {
  try {
    return await snapshotItem(item);
  } catch (error) {
    const gap = gapReason(error);
    if (!gap) throw error;
    await recordTrackingFailure(item.id, gap);
    return "untracked";
  }
}

async function snapshotItem(item: SnapshotItem): Promise<Outcome> {
  // drive.file access belongs to the person who picked the file.
  if (!item.linkedBy) throw new GoogleNotConnectedError();
  const { accessToken } = await getFreshAccessToken(item.linkedBy);

  const now = new Date();
  // Read before the export: an edit landing in between is then seen as a new
  // change next time instead of being missed.
  const info = await getTrackedFileInfo(accessToken, item.fileId);
  if (info.trashed) {
    await recordTrackingFailure(item.id, "file_unavailable" satisfies GapReason);
    return "untracked";
  }

  const check = {
    itemId: item.id,
    checkedAt: now.toISOString(),
    fileModifiedAt: info.modifiedAt,
    title: info.title,
  };

  const alreadySeen =
    item.contentSha256 !== null &&
    item.fileModifiedAt !== null &&
    Date.parse(item.fileModifiedAt) === Date.parse(info.modifiedAt);
  if (alreadySeen) {
    await recordSnapshotCheck({
      ...check,
      contentSha256: item.contentSha256!,
      newText: null,
      revisionRef: null,
      events: [],
      pausedFrom: null,
    });
    return "unchanged";
  }

  const text = await exportFileText(accessToken, item.fileId);
  const [revisions, members] = await Promise.all([
    listFileRevisions(accessToken, item.fileId),
    loadMemberEmails(item.projectId),
  ]);
  const contentSha256 = createHash("sha256").update(text).digest("hex");
  const revisionRef = revisions.at(-1)?.id ?? null;

  // First check of a newly linked file.
  if (item.contentSha256 === null || item.fileModifiedAt === null) {
    await recordSnapshotCheck({
      ...check,
      contentSha256,
      newText: text,
      revisionRef,
      events: eventsBeforeTracking(revisions, members),
      pausedFrom: null,
    });
    return "saved";
  }

  const textChanged = contentSha256 !== item.contentSha256;
  const previous = textChanged ? await loadLatestSnapshotText(item.id) : null;

  await recordSnapshotCheck({
    ...check,
    contentSha256,
    newText: textChanged ? text : null,
    revisionRef,
    events: editEvents({
      revisions,
      since: item.fileModifiedAt,
      fileModifiedAt: info.modifiedAt,
      members,
      size: textChanged ? changedLength(previous ?? "", text) : 0,
      textChanged,
    }),
    pausedFrom: pausedSince(item.lastSuccessAt, now),
  });
  return textChanged ? "saved" : "unchanged";
}

function gapReason(error: unknown): GapReason | null {
  if (error instanceof GoogleNotConnectedError || error instanceof GoogleReconnectRequiredError) {
    return "google_disconnected";
  }
  if (error instanceof DriveApiError) return gapReasonForDriveError(error.status, error.reason);
  return null;
}
