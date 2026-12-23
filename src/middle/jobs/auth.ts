import { createHash, timingSafeEqual } from "node:crypto";

// Background jobs are called by a scheduler, not a signed-in person, so they
// prove themselves with a shared secret. No secret configured means no access.
export function isAuthorizedJob(authorization: string | null, secret = process.env.CRON_SECRET): boolean {
  const expected = secret?.trim();
  if (!expected || !authorization) return false;
  return timingSafeEqual(digest(authorization), digest(`Bearer ${expected}`));
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}
