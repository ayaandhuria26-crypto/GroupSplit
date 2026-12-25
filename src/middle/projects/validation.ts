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
// The database only takes dates in this century too.
export function isValidIsoDate(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;

  const [, y, m, d] = match.map(Number);
  if (y < 2000 || y > 2099) return false;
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
    errors.dueDate = "That date doesn't exist. Check the day, month and year.";
  }

  if (Object.keys(errors).length > 0 || !name) {
    return { ok: false, errors };
  }
  return { ok: true, value: { name, className, dueDate } };
}

// Quick choices for a due date, counted from `today` ("2027-01-31").
export function dueDateShortcuts(today: string): { label: string; date: string }[] {
  const [year, month, day] = today.split("-").map(Number);
  // A month after January 31 is the last day of February, not March 3.
  const lastDayOfNextMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

  return [
    { label: "In 1 week", date: isoDate(year, month, day + 7) },
    { label: "In 2 weeks", date: isoDate(year, month, day + 14) },
    { label: "In a month", date: isoDate(year, month + 1, Math.min(day, lastDayOfNextMonth)) },
  ];
}

// Days and months may run over (January 38, month 13): Date.UTC moves them on.
function isoDate(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}
