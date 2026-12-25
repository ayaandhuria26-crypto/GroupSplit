// What the chat says when something didn't work, and its limits.

export const MESSAGE_MAX = 4000;
export const EMPTY_MESSAGE = "Write something first.";
export const LONG_MESSAGE = `Keep it under ${MESSAGE_MAX.toLocaleString("en-US")} characters.`;
export const TASK_GONE = "Someone deleted this task, and its comments with it.";
