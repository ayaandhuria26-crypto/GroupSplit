export const NAME_MAX = 80;

// Characters nobody can see: zero-width spaces, blank letters, marks that make
// text run backwards. The ones left out of this list are tabs and line breaks,
// which become spaces, and three joiners that some alphabets and emoji need.
const INVISIBLE = /(?![\t-\r\u200C\u200D\uFE0F])[\p{Cc}\p{Default_Ignorable_Code_Point}\u2800]/gu;
const JOINERS = /[\u200C\u200D\uFE0F]/g;

export type NameResult = { ok: true; name: string } | { ok: false; error: string };

export function cleanName(raw: unknown): NameResult {
  const typed = typeof raw === "string" ? raw : "";
  const name = typed.normalize("NFC").replace(INVISIBLE, "").replace(/\s+/g, " ").trim();

  if (name.replace(JOINERS, "") === "") {
    return { ok: false, error: "Type a name, so your group can tell who you are." };
  }
  if (name.length > NAME_MAX) {
    return { ok: false, error: `That name is too long. Use ${NAME_MAX} characters or fewer.` };
  }
  return { ok: true, name };
}
