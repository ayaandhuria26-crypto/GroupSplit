// Where to send someone after sign-in or connecting Drive. Only same-site
// paths are allowed, so a crafted link can't bounce users to another website.

export const DEFAULT_AFTER_SIGN_IN = "/projects";

export function safeNextPath(raw: string | null | undefined, fallback: string = DEFAULT_AFTER_SIGN_IN): string {
  if (!raw) return fallback;

  const value = raw.trim();
  // Must be a path on this site: "/x" but not "//evil.com" or "/\evil.com",
  // which browsers treat as links to another host.
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback;

  // Final check: resolving against a dummy origin must not change the host.
  try {
    const url = new URL(value, "https://groupsplit.invalid");
    // "/.//evil.com" only turns into "//evil.com" once it's resolved.
    if (url.origin !== "https://groupsplit.invalid" || url.pathname.startsWith("//")) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

// Search params can repeat (?next=a&next=b); only the first value counts.
export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

// Builds "/path?next=..." only when next differs from the default.
export function withNext(path: string, next: string | null | undefined): string {
  const safe = safeNextPath(next);
  return safe === DEFAULT_AFTER_SIGN_IN ? path : `${path}?next=${encodeURIComponent(safe)}`;
}
