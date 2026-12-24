// The database keeps up to this many characters.
export const TEACHER_EMAIL_MAX = 254;

const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Whoever signs in with the teacher's address sees everyone's private parts, so
// it can't be the address of someone in the group. An empty field is fine.
export function checkTeacherEmail(
  typed: string,
  groupEmails: { has(email: string): boolean },
): { ok: true; email: string | null } | { ok: false; error: string } {
  const email = typed.trim().toLowerCase();
  if (email === "") return { ok: true, email: null };
  if (email.length > TEACHER_EMAIL_MAX || !LOOKS_LIKE_EMAIL.test(email)) {
    return { ok: false, error: "That doesn’t look like an email address. Check it, or leave it empty." };
  }
  if (groupEmails.has(email)) {
    return {
      ok: false,
      error: "That’s the address of someone in your group. Type your teacher’s address, or leave it empty.",
    };
  }
  return { ok: true, email };
}
