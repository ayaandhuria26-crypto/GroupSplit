import type { GapReason } from "@/middle/snapshots/changes";
import { listOf } from "@/middle/tasks/names";
import { quoted } from "@/middle/tasks/results";

// What the submit page says when turning in or taking back didn't work.

// Things the group can decide to go ahead with.
export type Concern = "suggestions" | "pdfs";

export function isConcern(value: unknown): value is Concern {
  return value === "suggestions" || value === "pdfs";
}

export const FILES_NOT_READ =
  "Google is too busy right now to read your files one last time, so nothing was turned in. Try again in a minute.";
export const NO_REPORT = "The report couldn’t be worked out right now, so nothing was turned in. Try again in a minute.";
export const TURNING_IN_FAILED = "Something went wrong on our side, so nothing was turned in. Try again in a minute.";

export const OPEN_ALREADY = "This project is open again already.";
export const TOO_LATE = "A project can be taken back for 30 days. That time is over.";
export const TAKING_BACK_FAILED = "Something went wrong on our side, so the project is still turned in. Try again in a minute.";
export const ARCHIVED = "This project is archived, so it can’t be turned in or taken back anymore.";

// person is null when they aren't in the group any more.
export function turnedInAlready(person: { name: string; isViewer: boolean } | null): string {
  if (!person) return "This project is turned in already.";
  return person.isViewer ? "You turned this project in already." : `${person.name} turned this project in before you did.`;
}

export function askAbout(concern: Concern, files: readonly { title: string }[]): string {
  const titles = listOf(files.map(({ title }) => quoted(title)));
  const isOne = files.length === 1;
  if (concern === "pdfs") {
    return `Google couldn’t make a PDF of ${titles}, so nothing was turned in yet. Try again in a minute, or turn in without ${isOne ? "it" : "them"}.`;
  }
  return `${titles} ${isOne ? "has" : "have"} suggestions that nobody accepted or turned down, so nothing was turned in yet. Decide in Google Docs first, or turn in as it is. The report counts them as if they were accepted.`;
}

// Why there is no PDF of a file. The group and the teacher read this next to its name.
export const NO_PDF: Record<GapReason | "google_busy", string> = {
  google_disconnected: "There is no PDF, because whoever linked this file wasn’t connected to Google Drive anymore.",
  file_unavailable: "There is no PDF, because this file was deleted or couldn’t be opened anymore.",
  file_too_large: "There is no PDF, because this file is too big for Google to make one.",
  google_busy: "There is no PDF, because Google couldn’t make one when the project was turned in.",
};
