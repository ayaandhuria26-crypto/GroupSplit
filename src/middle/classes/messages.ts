import { CLASS_NAME_MAX } from "@/middle/projects/validation";
import { GENERIC_ERROR } from "@/middle/projects/errors";

export const NO_CLASS_NAME = "Give your class a name.";
export const LONG_CLASS_NAME = `Keep the name under ${CLASS_NAME_MAX} characters.`;
export const NO_CODE = "Type the code your teacher gave you.";
export const WRONG_CODE = "That isn’t a class code. A code has 8 letters and numbers, like 7F3A-09BC.";
export const CLASS_GONE = "That didn’t work. This class or project isn’t yours any more.";
export const NOTHING_TO_APPLY = "There is nothing to apply. The group may have taken the project back.";

// Postgres error codes that the class functions raise on purpose.
const MESSAGES: Record<string, string> = {
  P0002: "No class has that code. Check each letter, or ask your teacher for it.",
  GS410: "That’s your own class. A teacher sees private ratings, so you can’t be the teacher of your own group.",
  "42501": "That isn’t possible. Only the person who started a project can put it in a class, only while it’s open, and never in the demo.",
};

export function friendlyClassError(code: string | undefined): string {
  return (code && MESSAGES[code]) || GENERIC_ERROR;
}
