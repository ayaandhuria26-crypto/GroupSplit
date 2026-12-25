import "server-only";

// Until the school and the review board have said yes, only invited testers can
// sign in (SPEC.md, section 10). The demo needs no account, and nothing in it is real.
//
// TESTERS in the settings is a list of Google addresses, or the word "everyone".
// Online, no list means nobody, so forgetting it can't open the site.
export function isTester(email: string | null): boolean {
  const testers = (process.env.TESTERS ?? "").toLowerCase().split(/[\s,;]+/).filter(Boolean);
  if (testers.length === 0) {
    if (process.env.NODE_ENV !== "production") return true;
    console.error("Nobody can sign in, because TESTERS isn't set.");
    return false;
  }
  return testers.includes("everyone") || (email !== null && testers.includes(email.toLowerCase()));
}
