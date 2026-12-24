import { GENERIC_ERROR } from "@/middle/projects/errors";
import { GROUP_CHANGED } from "./ratings";

// What the forms on the report page say when something didn't work.

export const COMMENT_MAX = 4000;

export const NOT_FOUND = "This project no longer exists, or you’re not in it any more.";
export const TURNED_IN = "Your group turned this project in while the page was open, so nothing was saved.";
export const NUMBERS_CHANGED = "The numbers changed after you opened this page, so your answer wasn’t saved. Look at them again first.";
export const NO_NUMBERS = "There are no numbers to say yes to right now.";
export const EMPTY_COMMENT = "Write something first.";
export const LONG_COMMENT = `Keep it under ${COMMENT_MAX.toLocaleString("en-US")} characters.`;

// Postgres error codes the database raises on purpose. Raw errors never reach
// the page.
const MESSAGES: Record<string, string> = {
  "42501": "That isn’t possible any more. Something about the project changed while this page was open.",
  GS409: GROUP_CHANGED,
};

export function friendlyInputError(code: string | undefined): string {
  return (code && MESSAGES[code]) || GENERIC_ERROR;
}
