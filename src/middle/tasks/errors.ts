// Postgres error codes the task rules raise on purpose. Anything else gets a
// generic message, so raw database errors never reach the page.
const MESSAGES: Record<string, string> = {
  P0002: "That task no longer exists, or you’re not in this project.",
  "42501": "You can’t make that change. Your session may have ended; sign in again and retry.",
  "23514": "The task owner has to be someone who has joined the project.",
  GS405: "The teacher set this task’s size, so it can’t be changed here.",
  GS409: "This task changed after you opened the page. Check it again, then agree.",
  GS423: "This task is finished, so only the person who did it or the person who started the project can change it.",
};

export const GENERIC_TASK_ERROR = "Something went wrong on our side. Please try again in a moment.";

export function friendlyTaskError(code: string | undefined): string {
  return (code && MESSAGES[code]) || GENERIC_TASK_ERROR;
}

export function closedProjectMessage(status: "submitted" | "archived"): string {
  return `This project is ${status}, so its tasks can’t be changed.`;
}
