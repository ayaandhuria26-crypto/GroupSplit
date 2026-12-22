export const PROJECT_NAME_MAX = 120;
export const CLASS_NAME_MAX = 120;

export type NewProjectInput = {
  name: string;
  className: string | null;
  dueDate: string | null;
};

export type NewProjectFieldErrors = Partial<Record<keyof NewProjectInput, string>>;

export type ValidationResult =
  | { ok: true; value: NewProjectInput }
  | { ok: false; errors: NewProjectFieldErrors };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/\s+/g, " ");
  return trimmed === "" ? null : trimmed;
}

// A real calendar date in YYYY-MM-DD form, which is what <input type="date"> sends.
export function isValidIsoDate(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;

  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function validateNewProject(raw: {
  name: unknown;
  className: unknown;
  dueDate: unknown;
}): ValidationResult {
  const errors: NewProjectFieldErrors = {};

  const name = optionalText(raw.name);
  if (!name) {
    errors.name = "Give your project a name.";
  } else if (name.length > PROJECT_NAME_MAX) {
    errors.name = `Keep the name under ${PROJECT_NAME_MAX} characters.`;
  }

  const className = optionalText(raw.className);
  if (className && className.length > CLASS_NAME_MAX) {
    errors.className = `Keep the class name under ${CLASS_NAME_MAX} characters.`;
  }

  const dueDate = optionalText(raw.dueDate);
  if (dueDate && !isValidIsoDate(dueDate)) {
    errors.dueDate = "Pick a valid due date.";
  }

  if (Object.keys(errors).length > 0 || !name) {
    return { ok: false, errors };
  }
  return { ok: true, value: { name, className, dueDate } };
}

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}
