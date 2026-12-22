// Invite codes look like "7F3A-09BC". People paste them with spaces, lowercase
// letters or no dash, so everything is normalized before it reaches the database.

const CODE_BODY_LENGTH = 8;
const CODE_PATTERN = /^[0-9A-Z]{4}-[0-9A-Z]{4}$/;

export function normalizeInviteCode(raw: string | null | undefined): string | null {
  if (!raw) return null;

  const compact = raw.toUpperCase().replace(/[\s-]/g, "");
  if (compact.length !== CODE_BODY_LENGTH) return null;

  const code = `${compact.slice(0, 4)}-${compact.slice(4)}`;
  return CODE_PATTERN.test(code) ? code : null;
}

export function buildInviteLink(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, "")}/join/${encodeURIComponent(code)}`;
}
