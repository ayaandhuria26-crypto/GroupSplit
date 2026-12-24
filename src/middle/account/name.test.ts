import { describe, expect, it } from "vitest";
import { cleanName, NAME_MAX } from "./name";

function cleaned(raw: unknown): string | null {
  const result = cleanName(raw);
  return result.ok ? result.name : null;
}

describe("cleanName", () => {
  it("trims and collapses spaces, tabs and line breaks", () => {
    expect(cleaned("  Maya   Chen ")).toBe("Maya Chen");
    expect(cleaned("Maya\t\nChen")).toBe("Maya Chen");
    expect(cleaned("Maya\u00a0Chen")).toBe("Maya Chen");
  });

  it.each(["", "   ", "\n\t", null, undefined, 42])("refuses %j as empty", (raw) => {
    expect(cleaned(raw)).toBeNull();
  });

  it.each([
    ["a zero-width space", "\u200b"],
    ["joiners on their own", "\u200c\u200d"],
    ["a byte order mark", "\ufeff"],
    ["a blank Korean letter", "\u3164"],
    ["a blank Braille cell", "\u2800"],
    ["a mix of them with spaces", " \u200b \u00ad \u2060 "],
  ])("refuses a name that is only %s", (_what, raw) => {
    expect(cleaned(raw)).toBeNull();
  });

  it("takes invisible characters out of a real name", () => {
    expect(cleaned("Ma\u200bya \u200b Chen")).toBe("Maya Chen");
    expect(cleaned("Maya\u0000\u0007")).toBe("Maya");
  });

  it("removes marks that would flip the text after the name", () => {
    expect(cleaned("\u202eMaya\u202c")).toBe("Maya");
  });

  it.each(["Zoë O’Brien-Núñez", "李小龙", "محمد", "می‌رضا", "Sam 👩‍🎓", "X"])("keeps %s as typed", (name) => {
    expect(cleaned(name)).toBe(name);
  });

  it("stores an accent typed as two characters as one", () => {
    expect(cleaned("Zoe\u0308")).toBe("Zoë");
  });

  it("allows 80 characters and refuses 81", () => {
    expect(cleaned("x".repeat(NAME_MAX))).toHaveLength(80);
    expect(cleaned("x".repeat(NAME_MAX + 1))).toBeNull();
    // Counted after cleaning, so extra spaces don't use up the limit.
    expect(cleaned(`  ${"x".repeat(NAME_MAX)}  `)).toHaveLength(80);
  });

  it("says what to do in words", () => {
    expect(cleanName("")).toEqual({ ok: false, error: "Type a name, so your group can tell who you are." });
    expect(cleanName("x".repeat(200))).toEqual({
      ok: false,
      error: "That name is too long. Use 80 characters or fewer.",
    });
  });
});
