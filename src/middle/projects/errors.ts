// Postgres error codes that the project functions raise on purpose. Anything
// else gets a generic message, so raw database errors never reach the page.
const MESSAGES: Record<string, string> = {
  P0002: "That code doesn't match an active project. Check it with your group, or ask them for a new link.",
  "42501": "Your session has ended. Sign in again and retry.",
  "23514": "Some of the details aren't allowed. Check the name and try again.",
  GS403: "You were removed from this project. Ask the project creator if you should be added back.",
};

export const GENERIC_ERROR = "Something went wrong on our side. Please try again in a moment.";

export function friendlyProjectError(code: string | undefined): string {
  return (code && MESSAGES[code]) || GENERIC_ERROR;
}
