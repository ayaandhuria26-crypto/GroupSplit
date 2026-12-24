import { pausedSince } from "@/middle/snapshots/changes";

// Wording for a file's tracking status. Gaps are always "not tracked", never
// inactivity (SPEC section 4).

export type TrackingTone = "ok" | "waiting" | "problem";

const OPEN_GAP_TEXT: Record<string, string> = {
  google_disconnected: "Not tracked right now: the person who linked this file needs to reconnect Google Drive, or someone else can link it again.",
  file_unavailable: "Not tracked right now: the file was deleted, or the person who linked it lost edit access. Someone who can edit it can link it again.",
  file_too_large: "Not tracked right now: the file is too large for Google to share its text.",
};

const PAST_GAP_TEXT: Record<string, string> = {
  google_disconnected: "Google Drive was disconnected",
  file_unavailable: "the file couldn’t be opened",
  file_too_large: "the file was too large",
  checks_paused: "GroupSplit wasn’t running",
};

// The short version, for places that only need one line about a file.
export function trackingStatus(
  lastCheckedAt: string | null,
  openGapReason: string | null,
  now: Date = new Date(),
): { tone: TrackingTone; text: string } {
  if (openGapReason) {
    return { tone: "problem", text: OPEN_GAP_TEXT[openGapReason] ?? "Not tracked right now." };
  }
  if (!lastCheckedAt) return { tone: "waiting", text: "Waiting for the first check." };
  return { tone: "ok", text: `Last checked ${timeAgo(lastCheckedAt, now)}.` };
}

export type Linker = { who: "viewer" } | { who: "teammate"; name: string } | { who: "former member" };

export type FileStatus = {
  tone: TrackingTone | "late" | "demo";
  text: string;
  // What to do about it and who can do it. Null when there's nothing to do.
  advice: string | null;
  // True when the reader fixes it by reconnecting their own Google Drive.
  reconnect: boolean;
};

// The first copy takes a few seconds. After this long, something held it up.
const FIRST_COPY_MS = 45_000;

// The full version, for the Files page.
export function fileStatus(
  file: {
    isDemo: boolean;
    linkedAt: string;
    linkedBy: string | null;
    linker: Linker;
    lastCheckedAt: string | null;
    openGap: { from: string; reason: string; userId: string | null } | null;
  },
  now: Date = new Date(),
): FileStatus {
  const { openGap, lastCheckedAt } = file;

  // Nobody can change it, so a demo is never checked.
  if (file.isDemo) return { tone: "demo", text: "Made up for this demo.", advice: null, reconnect: false };

  if (openGap) {
    // The gap belongs to the person whose connection failed. If it's someone
    // else's file now, it was linked again and only needs its next check.
    if (openGap.userId !== file.linkedBy) return waiting("Linked again. Waiting for the next check.");
    return {
      tone: "problem",
      text: `Not tracked since ${momentFormat.format(new Date(openGap.from))}.`,
      ...nextStep(openGap.reason, file.linker),
    };
  }

  if (!lastCheckedAt) {
    if (now.getTime() - Date.parse(file.linkedAt) < FIRST_COPY_MS) return waiting("Saving the first copy…");
    return waiting("The first copy isn’t saved yet.", "GroupSplit tries again every few minutes. You can keep working.");
  }

  const checked = `Last checked ${timeAgo(lastCheckedAt, now)}.`;
  if (pausedSince(lastCheckedAt, now)) {
    return {
      tone: "late",
      text: checked,
      advice:
        "Checks are running late on our side, so you don’t need to do anything. That time shows as “not tracked”, never as nobody working.",
      reconnect: false,
    };
  }
  return { tone: "ok", text: `Tracked. ${checked}`, advice: null, reconnect: false };
}

// One line about all the files together, for the top of the list.
export function trackingSummary(statuses: FileStatus[]): string {
  const count = (tone: FileStatus["tone"]) => statuses.filter((status) => status.tone === tone).length;
  const problems = count("problem");
  const toCheck = count("waiting");
  const late = count("late") > 0;

  if (count("demo") > 0) return "This is a demo, so there are no new edits to check.";

  if (statuses.length === 1) {
    if (problems) return "It isn’t tracked right now.";
    if (toCheck) return "It’s waiting to be checked.";
    return late ? "Checks are running late." : "It’s tracked.";
  }

  const parts: string[] = [];
  if (problems > 0) parts.push(`${problems} ${problems === 1 ? "isn’t" : "aren’t"} tracked right now.`);
  if (toCheck > 0) parts.push(`${toCheck} ${toCheck === 1 ? "is" : "are"} waiting to be checked.`);
  if (parts.length > 0) return parts.join(" ");
  return late ? "Checks are running late." : "All of them are tracked.";
}

function waiting(text: string, advice: string | null = null): FileStatus {
  return { tone: "waiting", text, advice, reconnect: false };
}

function nextStep(reason: string, linker: Linker): { advice: string; reconnect: boolean } {
  if (reason === "google_disconnected" && linker.who === "viewer") {
    return { advice: "Your Google Drive connection ended.", reconnect: true };
  }
  return { advice: adviceForOthers(reason, linker), reconnect: false };
}

function adviceForOthers(reason: string, linker: Linker): string {
  switch (reason) {
    case "google_disconnected":
      return linker.who === "teammate"
        ? `${linker.name} needs to reconnect Google Drive. Or, if you can edit this file, link it again yourself.`
        : "The person who linked it isn’t in the group anymore. Anyone who can edit it can link it again.";
    case "file_unavailable":
      if (linker.who === "viewer") {
        return "Google won’t open it for you. Check that it isn’t in the trash and that you can still edit it.";
      }
      return linker.who === "teammate"
        ? `It may be in the trash, or ${linker.name} can’t edit it anymore. Anyone who can edit it can link it again.`
        : "It may be in the trash. Anyone who can edit it can link it again.";
    case "file_too_large":
      return "It’s too big for Google to share its text. Move part of it into a new file, then link that one too.";
    default:
      return "GroupSplit keeps trying.";
  }
}

export function gapReasonText(reason: string): string {
  return PAST_GAP_TEXT[reason] ?? "tracking was interrupted";
}

// "Jan 5, 4:10 PM to Jan 5, 6:00 PM: Google Drive was disconnected". A gap that
// isn't over yet has no end.
export function gapText(gap: { from: string; to: string | null; reason: string }): string {
  const from = momentFormat.format(new Date(gap.from));
  const when = gap.to ? `${from} to ${momentFormat.format(new Date(gap.to))}` : `Since ${from}`;
  return `${when}: ${gapReasonText(gap.reason)}`;
}

const momentFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function timeAgo(iso: string, now: Date): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - Date.parse(iso)) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}
