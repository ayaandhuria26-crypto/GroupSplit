// Wording for a file's tracking status. Gaps are always "not tracked", never
// inactivity (SPEC section 4).

export type TrackingTone = "ok" | "waiting" | "problem";

const OPEN_GAP_TEXT: Record<string, string> = {
  google_disconnected: "Not tracked right now: the person who linked this file needs to reconnect Google Drive.",
  file_unavailable: "Not tracked right now: the file was deleted, or the person who linked it lost edit access.",
  file_too_large: "Not tracked right now: the file is too large for Google to share its text.",
};

const PAST_GAP_TEXT: Record<string, string> = {
  google_disconnected: "Google Drive was disconnected",
  file_unavailable: "the file couldn't be opened",
  file_too_large: "the file was too large",
  checks_paused: "GroupSplit wasn't running",
};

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

export function gapReasonText(reason: string): string {
  return PAST_GAP_TEXT[reason] ?? "tracking was interrupted";
}

function timeAgo(iso: string, now: Date): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - Date.parse(iso)) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}
