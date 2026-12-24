import "server-only";
import { createHash } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
import {
  getFreshAccessToken,
  GoogleNotConnectedError,
  GoogleReconnectRequiredError,
} from "@/backend/google/accessToken";
import { DriveApiError } from "@/backend/google/driveFiles";
import {
  getTrackedFileInfo,
  listFileRevisions,
  readFileText,
  type Revision,
  type TrackedFileInfo,
} from "@/backend/google/driveHistory";
import {
  loadLatestSnapshotText,
  loadMemberEmails,
  loadProjectItems,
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
  nobodyListedSince,
  pausedSince,
  type GapReason,
} from "./changes";

// One look at one file: what does it say now, and who changed it?

// How often to re-read a file that someone is editing during the check.
const READ_ATTEMPTS = 3;
// New words show up up to half a second before Google lists who typed them.
const EDITOR_LIST_DELAY_MS = 1_000;
// How often the last copy looks for whoever typed the newest words.
const LAST_COPY_LOOKS = 3;
const LAST_COPY_PAUSE_MS = 2_000;

export type CheckOutcome = "saved" | "unchanged" | "untracked";

// The regular check. The next one is two minutes away, so what Google doesn't
// know yet can wait.
export async function checkFile(item: SnapshotItem): Promise<CheckOutcome> {
  try {
    const file = await openFile(item);

    if (wasReadBefore(item) && !isNewer(file.info.modifiedAt, item.fileModifiedAt)) {
      await recordSnapshotCheck({
        ...checkOf(item, file),
        fileModifiedAt: item.fileModifiedAt,
        contentSha256: item.contentSha256,
        newText: null,
        revisionRef: null,
        events: [],
        pausedFrom: null,
      });
      return "unchanged";
    }

    const content = await readTextAndEditors(file);
    const textChanged = content.sha256 !== item.contentSha256;
    if (
      wasReadBefore(item) &&
      textChanged &&
      editorsNotListedYet(content.revisions, item.fileModifiedAt, file.info.modifiedAt, file.openedAt)
    ) {
      return "unchanged";
    }

    await saveContent(item, file, content);
    return textChanged ? "saved" : "unchanged";
  } catch (error) {
    await recordGap(item, error);
    return "untracked";
  }
}

// The last copy before a project is turned in. Nobody looks again later, so it
// reads the text even when Google says nothing changed, because that can be over
// a minute late. It also waits a few seconds for the name of whoever typed the
// newest words.
//
// Answers why nobody can look at the file any more, or null when all is well.
// Throws when Google just has a problem right now.
export async function takeLastCopy(item: SnapshotItem): Promise<GapReason | null> {
  try {
    if (await copyNow(item)) return null;

    // The regular check saved something in between, so start again from there.
    const newest = (await loadProjectItems(item.projectId)).find(({ id }) => id === item.id);
    if (newest) await copyNow(newest);
    return null;
  } catch (error) {
    return recordGap(item, error);
  }
}

async function copyNow(item: SnapshotItem): Promise<boolean> {
  const file = await openFile(item);
  let content = await readTextAndEditors(file);

  const hasWordsByNobody = () =>
    wasReadBefore(item) &&
    content.sha256 !== item.contentSha256 &&
    nobodyListedSince(content.revisions, item.fileModifiedAt);

  for (let look = 1; look < LAST_COPY_LOOKS && hasWordsByNobody(); look++) {
    await pause(LAST_COPY_PAUSE_MS);
    content = await readTextAndEditors(file);
  }
  return saveContent(item, file, content);
}

type OpenFile = { accessToken: string; id: string; info: TrackedFileInfo; openedAt: Date };

async function openFile(item: SnapshotItem): Promise<OpenFile> {
  // drive.file access belongs to the person who picked the file.
  if (!item.linkedBy) throw new GoogleNotConnectedError();
  const { accessToken } = await getFreshAccessToken(item.linkedBy);

  const openedAt = new Date();
  const info = await getTrackedFileInfo(accessToken, item.fileId);
  // A file in the trash is as good as deleted.
  if (info.trashed) throw new DriveApiError("The file is in the trash", 404);
  return { accessToken, id: item.fileId, info, openedAt };
}

type FileContent = {
  text: string;
  sha256: string;
  revisions: Revision[];
  // Every edit up to this time is in the text.
  readUpTo: string | null;
};

// The text, and everyone who had edited it by then. If an edit lands while we
// read, the two may not match, so read again. When someone never stops typing,
// the last read is used, and readUpTo makes the next check read the file again.
async function readTextAndEditors({ accessToken, id, info }: OpenFile): Promise<FileContent> {
  let before = await listFileRevisions(accessToken, id);

  for (let attempt = 1; ; attempt++) {
    const text = await readFileText(accessToken, id, info.mimeType);
    await pause(EDITOR_LIST_DELAY_MS);
    const revisions = await listFileRevisions(accessToken, id);

    const readUpTo = before.at(-1)?.modifiedAt ?? null;
    if (revisions.at(-1)?.modifiedAt === before.at(-1)?.modifiedAt || attempt === READ_ATTEMPTS) {
      return { text, sha256: createHash("sha256").update(text).digest("hex"), revisions, readUpTo };
    }
    before = revisions;
  }
}

// False when another check has saved this file in the meantime.
async function saveContent(item: SnapshotItem, file: OpenFile, content: FileContent): Promise<boolean> {
  const { info, openedAt } = file;
  const { text, sha256, revisions, readUpTo } = content;
  const members = await loadMemberEmails(item.projectId);
  const newestTime = readUpTo && isNewer(readUpTo, info.modifiedAt) ? readUpTo : info.modifiedAt;
  const check = {
    ...checkOf(item, file),
    contentSha256: sha256,
    revisionRef: revisions.at(-1)?.id ?? null,
  };

  if (!wasReadBefore(item)) {
    return recordSnapshotCheck({
      ...check,
      fileModifiedAt: newestTime,
      newText: text,
      events: eventsBeforeTracking(revisions, members),
      pausedFrom: null,
    });
  }

  const textChanged = sha256 !== item.contentSha256;
  const previous = textChanged ? await loadLatestSnapshotText(item.id) : null;
  const events = editEvents({
    revisions,
    since: item.fileModifiedAt,
    // Google's time can still be the one from before these words were typed.
    fileModifiedAt: isNewer(info.modifiedAt, item.fileModifiedAt) ? info.modifiedAt : openedAt.toISOString(),
    members,
    size: textChanged ? changedLength(previous ?? "", text) : 0,
    textChanged,
  });

  return recordSnapshotCheck({
    ...check,
    // The next check starts from here.
    fileModifiedAt: isNewer(newestTime, item.fileModifiedAt) ? newestTime : item.fileModifiedAt,
    newText: textChanged ? text : null,
    events,
    // Nobody missed anything if nothing was edited.
    pausedFrom: events.length > 0 ? pausedSince(item.lastSuccessAt, openedAt) : null,
  });
}

function checkOf(item: SnapshotItem, { info, openedAt }: OpenFile) {
  return {
    itemId: item.id,
    expectedModifiedAt: item.fileModifiedAt,
    checkedAt: openedAt.toISOString(),
    title: info.title,
  };
}

type KnownItem = SnapshotItem & { fileModifiedAt: string; contentSha256: string };

function wasReadBefore(item: SnapshotItem): item is KnownItem {
  return item.fileModifiedAt !== null && item.contentSha256 !== null;
}

function isNewer(time: string, than: string): boolean {
  return Date.parse(time) > Date.parse(than);
}

// Throws again when it's only a problem for the moment.
async function recordGap(item: SnapshotItem, error: unknown): Promise<GapReason> {
  const reason = gapReason(error);
  if (!reason) throw error;
  await recordTrackingFailure(item.id, reason);
  return reason;
}

// Null means Google only has a problem right now, so trying again can help.
export function gapReason(error: unknown): GapReason | null {
  if (error instanceof GoogleNotConnectedError || error instanceof GoogleReconnectRequiredError) {
    return "google_disconnected";
  }
  if (error instanceof DriveApiError) return gapReasonForDriveError(error.status, error.reason);
  return null;
}
