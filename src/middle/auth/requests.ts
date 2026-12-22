// Form posts that change state (sign out, disconnect) must come from our own
// pages. Session cookies are SameSite=Lax already; this is a second check.
export function isSameOriginPost(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}
