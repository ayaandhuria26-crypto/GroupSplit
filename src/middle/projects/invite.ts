// Invite codes look like "7F3A-09BC". People type them with spaces, lowercase
// letters or no dash, so everything is normalized before it reaches the database.

const CODE_BODY_LENGTH = 8;
const CODE_PATTERN = /^[0-9A-Z]{4}-[0-9A-Z]{4}$/;

export function normalizeInviteCode(raw: string | null | undefined): string | null {
  if (!raw) return null;

  const compact = raw
    .toUpperCase()
    // Spaces and any kind of dash: phones like to swap "-" for a longer one.
    .replace(/[\s\p{Pd}]/gu, "")
    // Codes only use 0-9 and A-F, so these are digits someone misread.
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  if (compact.length !== CODE_BODY_LENGTH) return null;

  const code = `${compact.slice(0, 4)}-${compact.slice(4)}`;
  return CODE_PATTERN.test(code) ? code : null;
}

const CODE_IN_LINK = /\/join\/([0-9a-z]{4}-?[0-9a-z]{4})(?![0-9a-z])/i;
const CODE_IN_MESSAGE = /(?:^|[^0-9a-z-])([0-9a-f]{4}-[0-9a-f]{4})(?![0-9a-z-])/i;

// Finds the code in whatever someone typed or pasted: the code itself, the
// invite link, or a whole message with one of them in it.
export function findInviteCode(text: string): string | null {
  const found = CODE_IN_LINK.exec(text) ?? CODE_IN_MESSAGE.exec(text);
  return normalizeInviteCode(found ? found[1] : text);
}

// What the code box shows while someone types: the dash goes in by itself, and
// a pasted link shrinks to its code. Anything else stays exactly as typed.
export function tidyTypedCode(text: string): string {
  if (/^[0-9a-z]{5,8}$/i.test(text)) return `${text.slice(0, 4)}-${text.slice(4)}`;
  const longerThanACode = text.length > CODE_BODY_LENGTH + 1;
  return longerThanACode ? (findInviteCode(text) ?? text) : text;
}

export function buildInviteLink(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, "")}/join/${encodeURIComponent(code)}`;
}
