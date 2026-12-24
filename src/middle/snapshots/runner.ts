import "server-only";
import { createHash } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
import {
  getFreshAccessToken,
  GoogleNotConnectedError,
  GoogleReconnectRequiredError,
} from "@/backend/google/accessToken";
import { DriveApiError } from "@/backend/google/driveFiles";
import { getTrackedFileInfo, listFileRevisions, readFileText, type Revision } from "@/backend/google/driveHistory";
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
  editorsNotListedYet,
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
// How often to re-read a file that someone is editing during the check.
const READ_ATTEMPTS = 3;
// New words show up up to half a second before Google lists who typed them.
const EDITOR_LIST_DELAY_MS = 1_000;

export type SnapshotRunSummary = {
  checked: number;
  saved: number;
  unchanged: number;
  untracked: number;
  failed: number;
};

type Outcome = "saved" | "unchanged" | "untracked";

export async function runSnapshotJob(maxItems = MAX_ITEMS_PER_RUN): Promise<SnapshotRunSummary> {
  const startedAt = Date.now();
  const summary: SnapshotRunSummary = { checked: 0, saved: 0, unchanged: 0, untracked: 0, failed: 0 };

  while (summary.checked < maxItems && Date.now() - startedAt < TIME_BUDGET_MS) {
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
  const info = await getTrackedFileInfo(accessToken, item.fileId);
  if (info.trashed) {
    await recordTrackingFailure(item.id, "file_unavailable" satisfies GapReason);
    return "untracked";
  }

  const check = {
    itemId: item.id,
    expectedModifiedAt: item.fileModifiedAt,
    checkedAt: now.toISOString(),
    title: info.title,
  };

  // Nothing new since the last check.
  if (
    item.contentSha256 !== null &&
    item.fileModifiedAt !== null &&
    Date.parse(info.modifiedAt) <= Date.parse(item.fileModifiedAt)
  ) {
    await recordSnapshotCheck({
      ...check,
      fileModifiedAt: item.fileModifiedAt,
      contentSha256: item.contentSha256,
      newText: null,
      revisionRef: null,
      events: [],
      pausedFrom: null,
    });
    return "unchanged";
  }

  const members = await loadMemberEmails(item.projectId);
  const { text, revisions, readUpTo } = await readTextAndEditors(accessToken, item.fileId, info.mimeType);
  const contentSha256 = createHash("sha256").update(text).digest("hex");
  const revisionRef = revisions.at(-1)?.id ?? null;
  // The next check starts from here.
  const fileModifiedAt = readUpTo && Date.parse(readUpTo) > Date.parse(info.modifiedAt) ? readUpTo : info.modifiedAt;

  // First check of a newly linked file.
  if (item.contentSha256 === null || item.fileModifiedAt === null) {
    await recordSnapshotCheck({
      ...check,
      fileModifiedAt,
      contentSha256,
      newText: text,
      revisionRef,
      events: eventsBeforeTracking(revisions, members),
      pausedFrom: null,
    });
    return "saved";
  }

  const textChanged = contentSha256 !== item.contentSha256;
  if (textChanged && editorsNotListedYet(revisions, item.fileModifiedAt, info.modifiedAt, now)) return "unchanged";

  const previous = textChanged ? await loadLatestSnapshotText(item.id) : null;

  await recordSnapshotCheck({
    ...check,
    fileModifiedAt,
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

// The text, and everyone who had edited it by then. If an edit lands while we
// read, the two may not match, so read again. When someone never stops typing,
// the last read is used, and readUpTo makes the next check read the file again.
async function readTextAndEditors(accessToken: string, fileId: string, mimeType: string) {
  let before = await listFileRevisions(accessToken, fileId);

  for (let attempt = 1; ; attempt++) {
    const text = await readFileText(accessToken, fileId, mimeType);
    await pause(EDITOR_LIST_DELAY_MS);
    const revisions = await listFileRevisions(accessToken, fileId);

    const readUpTo = before.at(-1)?.modifiedAt ?? null;
    if (revisions.at(-1)?.modifiedAt === before.at(-1)?.modifiedAt || attempt === READ_ATTEMPTS) {
      return { text, revisions, readUpTo };
    }
    before = revisions;
  }
}

function gapReason(error: unknown): GapReason | null {
  if (error instanceof GoogleNotConnectedError || error instanceof GoogleReconnectRequiredError) {
    return "google_disconnected";
  }
  if (error instanceof DriveApiError) return gapReasonForDriveError(error.status, error.reason);
  return null;
}
