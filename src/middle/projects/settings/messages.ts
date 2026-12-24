import { NOTHING_CHANGED } from "@/backend/projects/settings";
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

const FAILED = {
  not_allowed: "That didn’t work. Only the person who started the project can do that, and someone else may have changed it already.",
  last_person: "You’re the last person in this project, so there’s nobody to leave it to. You can delete it instead.",
  unknown: GENERIC_ERROR,
};

export type DoneKey = keyof typeof DONE;
export type FailedKey = keyof typeof FAILED;

export function doneMessage(key: string | undefined): string | null {
  return key && Object.hasOwn(DONE, key) ? DONE[key as DoneKey] : null;
}

export function failedMessage(key: string | undefined): string | null {
  return key && Object.hasOwn(FAILED, key) ? FAILED[key as FailedKey] : null;
}

export function failedKey(code: string | undefined): FailedKey {
  return code === NOTHING_CHANGED || code === "42501" ? "not_allowed" : "unknown";
}
