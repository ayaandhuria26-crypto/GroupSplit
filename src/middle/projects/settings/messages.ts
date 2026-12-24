import type { ProjectStatus } from "@/backend/projects/queries";
import { NOTHING_CHANGED } from "@/backend/projects/settings";
import { TAKE_BACK } from "../closed";
import { GENERIC_ERROR } from "../errors";

// Buttons on the settings page end with a short key in the address, and the
// page that opens next shows the sentence that belongs to it.
const DONE = {
  left: "You left the project.",
  deleted: "The project was deleted.",
  removed: "They’re out of the project. Their unfinished tasks are free for someone else to take.",
  allowed_back: "They can join again with the invite code.",
  new_code: "You have a new invite code. The old code and link have stopped working.",
};

// Said instead when the project isn't open. Then its tasks stay as they are, and
// nobody can join it.
const DONE_IN_CLOSED: Partial<Record<DoneKey, string>> = {
  removed: "They’re out of the project.",
  allowed_back: "They can join again with the invite code once this project is open again.",
};

const FAILED = {
  turned_in: `This project is turned in, so nothing was changed. ${TAKE_BACK}`,
  archived: "This project is archived, so nothing was changed.",
  not_allowed: "That didn’t work. Only the person who started the project can do that, and someone else may have changed it already.",
  last_person: "You’re the last person in this project, so there’s nobody to leave it to. You can delete it instead.",
  unknown: GENERIC_ERROR,
};

export type DoneKey = keyof typeof DONE;
export type FailedKey = keyof typeof FAILED;

export function doneMessage(key: string | undefined, status: ProjectStatus = "active"): string | null {
  if (!key || !Object.hasOwn(DONE, key)) return null;
  const inClosed = DONE_IN_CLOSED[key as DoneKey];
  return status !== "active" && inClosed ? inClosed : DONE[key as DoneKey];
}

export function failedMessage(key: string | undefined): string | null {
  return key && Object.hasOwn(FAILED, key) ? FAILED[key as FailedKey] : null;
}

export function failedKey(code: string | undefined): FailedKey {
  if (code === "submitted") return "turned_in";
  if (code === "archived") return "archived";
  return code === NOTHING_CHANGED || code === "42501" ? "not_allowed" : "unknown";
}
