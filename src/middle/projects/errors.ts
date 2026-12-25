// Postgres error codes that the project functions raise on purpose. Anything
// else gets a generic message, so raw database errors never reach the page.
const MESSAGES: Record<string, string> = {
  P0002: "That code doesn't match an active project. Check each letter, or ask your group for their newest link. Nobody can join a project that is turned in.",
  "42501": "Your session has ended. Sign in again, then try once more.",
  "23514": "Some of the details aren't allowed. Check the name and try again.",
  GS410: "You’re the teacher of this group’s class, so you can’t be in the group too. Open it from your classes.",
  GS403: "You were removed from this project, so the code doesn't work for you. Ask the person who started it to let you back in.",
};

export const GENERIC_ERROR = "Something went wrong on our side. Please try again in a moment.";

export function friendlyProjectError(code: string | undefined): string {
  return (code && MESSAGES[code]) || GENERIC_ERROR;
}
