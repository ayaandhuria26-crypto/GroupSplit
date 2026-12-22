// Postgres error codes the task rules raise on purpose. Anything else gets a
// generic message, so raw database errors never reach the page.
const MESSAGES: Record<string, string> = {
  P0002: "That task no longer exists, or you're not in this project.",
  "42501": "You can't make that change. Your session may have ended; sign in again and retry.",
  "23514": "The task owner has to be someone who has joined the project.",
};

export const GENERIC_TASK_ERROR = "Something went wrong on our side. Please try again in a moment.";

export function friendlyTaskError(code: string | undefined): string {
  return (code && MESSAGES[code]) || GENERIC_TASK_ERROR;
}

// Short keys used in the ?error= query string after a quick action fails.
const ACTION_ERRORS: Record<string, string> = {
  not_found: MESSAGES.P0002,
  forbidden: MESSAGES["42501"],
  owner: MESSAGES["23514"],
  unknown: GENERIC_TASK_ERROR,
};

export function errorKeyFor(code: string | undefined): keyof typeof ACTION_ERRORS {
  if (code === "P0002") return "not_found";
  if (code === "42501") return "forbidden";
  if (code === "23514") return "owner";
  return "unknown";
}

export function messageForErrorKey(key: string | undefined): string | null {
  if (!key) return null;
  return ACTION_ERRORS[key] ?? null;
}
