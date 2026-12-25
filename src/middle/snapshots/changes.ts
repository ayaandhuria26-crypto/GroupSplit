import type { ActivityEvent } from "@/backend/snapshots/store";
import type { Revision } from "@/backend/google/driveHistory";

// Pure helpers for the snapshot job. No I/O, so they're easy to test.

// If nothing was checked for this long and the file changed meanwhile, we can't
// say who did what in between, so that stretch is reported as "not tracked".
const PAUSED_AFTER_MS = 15 * 60 * 1000;

// If new words have no listed editor yet, look again for this long.
const WAIT_FOR_EDITOR_MS = 10 * 60 * 1000;

export type GapReason = "google_disconnected" | "file_unavailable" | "file_too_large";

// Length of the stretch that differs once the matching start and end are
// ignored. A rough activity measure; the scoring engine does the real diff.
export function changedLength(before: string, after: string): number {
  const shortest = Math.min(before.length, after.length);

  let start = 0;
  while (start < shortest && before[start] === after[start]) start++;

  let end = 0;
  while (end < shortest - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end++;

  return Math.max(before.length, after.length) - start - end;
}

// One event per person who edited since the previous check. When several people
// did, the change is split evenly rather than guessed (SPEC section 4).
export function editEvents(options: {
  revisions: Revision[];
  since: string;
  fileModifiedAt: string;
  members: Map<string, string>;
  size: number;
  textChanged: boolean;
}): ActivityEvent[] {
  const type = options.textChanged ? "edit" : "format_edit";
  const latestByEditor = new Map<string | null, string>();

  for (const revision of newerRevisions(options.revisions, options.since)) {
    const latest = latestByEditor.get(revision.editorEmail);
    if (!latest || Date.parse(revision.modifiedAt) > Date.parse(latest)) {
      latestByEditor.set(revision.editorEmail, revision.modifiedAt);
    }
  }

  // Still nobody listed after waiting: record an unknown editor instead of
  // dropping the new words. Without new words it was only a new file name.
  if (latestByEditor.size === 0 && options.textChanged) latestByEditor.set(null, options.fileModifiedAt);

  const editors = [...latestByEditor];
  const share = Math.floor(options.size / editors.length);
  const remainder = options.size % editors.length;

  return editors.map(([email, occurredAt], index) => ({
    ...identify(email, options.members),
    type,
    occurredAt,
    size: share + (index < remainder ? 1 : 0),
  }));
}

// Google lists an edit within a second, but can be over a minute late with the
// file's own changed time. So everyone listed since the last check counts, also
// when their edit is newer than that time.
function newerRevisions(revisions: Revision[], since: string): Revision[] {
  return revisions.filter((revision) => Date.parse(revision.modifiedAt) > Date.parse(since));
}

// True when it's worth waiting for the next check so the editor gets credited.
export function editorsNotListedYet(revisions: Revision[], since: string, fileModifiedAt: string, now: Date): boolean {
  return nobodyListedSince(revisions, since) && now.getTime() - Date.parse(fileModifiedAt) < WAIT_FOR_EDITOR_MS;
}

export function nobodyListedSince(revisions: Revision[], since: string): boolean {
  return newerRevisions(revisions, since).length === 0;
}

// Edits made before the file was linked: we know who and when, not how much.
export function eventsBeforeTracking(revisions: Revision[], members: Map<string, string>): ActivityEvent[] {
  return revisions.map((revision) => ({
    ...identify(revision.editorEmail, members),
    type: "before_tracking",
    occurredAt: revision.modifiedAt,
    size: 0,
  }));
}

export function pausedSince(lastSuccessAt: string | null, now: Date): string | null {
  if (!lastSuccessAt) return null;
  return now.getTime() - Date.parse(lastSuccessAt) > PAUSED_AFTER_MS ? lastSuccessAt : null;
}

// Null means a temporary problem: try again next time without opening a gap.
export function gapReasonForDriveError(status: number, reason: string | undefined): GapReason | null {
  if (status === 401) return "google_disconnected";
  if (status === 404) return "file_unavailable";
  if (status === 403) {
    if (reason === "exportSizeLimitExceeded") return "file_too_large";
    if (reason && /rate_?limit|quota|daily_?limit/i.test(reason)) return null;
    return "file_unavailable";
  }
  return null;
}

function identify(email: string | null, members: Map<string, string>): { userId: string | null; email: string | null } {
  const userId = email ? (members.get(email) ?? null) : null;
  return { userId, email: userId ? null : email };
}
