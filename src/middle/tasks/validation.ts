import { isUuid, isValidIsoDate } from "@/middle/projects/validation";

export const TASK_TITLE_MAX = 200;
export const TASK_DESCRIPTION_MAX = 2000;

export const TASK_SIZES = ["S", "M", "L"] as const;
export const TASK_STATUSES = ["todo", "doing", "done"] as const;

export type TaskSizeValue = (typeof TASK_SIZES)[number];
export type TaskStatusValue = (typeof TASK_STATUSES)[number];

export type TaskInput = {
  title: string;
  description: string | null;
  size: TaskSizeValue;
  ownerId: string | null;
  dueDate: string | null;
};

export type TaskFieldErrors = Partial<Record<keyof TaskInput, string>>;

export type TaskValidationResult = { ok: true; value: TaskInput } | { ok: false; errors: TaskFieldErrors };

function singleLine(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/\s+/g, " ");
  return trimmed === "" ? null : trimmed;
}

// Descriptions keep their line breaks; only the ends are trimmed.
function multiLine(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\r\n/g, "\n").trim();
  return trimmed === "" ? null : trimmed;
}

export function isTaskSize(value: unknown): value is TaskSizeValue {
  return typeof value === "string" && (TASK_SIZES as readonly string[]).includes(value);
}

export function isTaskStatus(value: unknown): value is TaskStatusValue {
  return typeof value === "string" && (TASK_STATUSES as readonly string[]).includes(value);
}

// "Agree to all" sends "<task id>:<version on the screen>" once per task.
export function parseSeenTasks(values: readonly unknown[]): { taskId: string; version: number }[] {
  const seen = new Map<string, number>();
  for (const value of values) {
    const [taskId, version] = typeof value === "string" ? value.split(":") : [];
    if (taskId && isUuid(taskId) && /^\d{1,9}$/.test(version ?? "")) seen.set(taskId, Number(version));
  }
  return [...seen].map(([taskId, version]) => ({ taskId, version }));
}

// `memberIds` are the joined members' user ids; an owner must be one of them.
export function validateTask(
  raw: { title: unknown; description: unknown; size: unknown; ownerId: unknown; dueDate: unknown },
  memberIds: readonly string[],
): TaskValidationResult {
  const errors: TaskFieldErrors = {};

  const title = singleLine(raw.title);
  if (!title) {
    errors.title = "Give the task a short name.";
  } else if (title.length > TASK_TITLE_MAX) {
    errors.title = `Keep the name under ${TASK_TITLE_MAX} characters.`;
  }

  const description = multiLine(raw.description);
  if (description && description.length > TASK_DESCRIPTION_MAX) {
    errors.description = `Keep the description under ${TASK_DESCRIPTION_MAX} characters.`;
  }

  const size = raw.size;
  if (!isTaskSize(size)) {
    errors.size = "Pick a size: S, M or L.";
  }

  const ownerId = singleLine(raw.ownerId);
  if (ownerId && !memberIds.includes(ownerId)) {
    errors.ownerId = "Pick someone who has joined the project.";
  }

  const dueDate = singleLine(raw.dueDate);
  if (dueDate && !isValidIsoDate(dueDate)) {
    errors.dueDate = "Pick a valid due date.";
  }

  if (Object.keys(errors).length > 0 || !title || !isTaskSize(size)) {
    return { ok: false, errors };
  }
  return { ok: true, value: { title, description, size, ownerId, dueDate } };
}
