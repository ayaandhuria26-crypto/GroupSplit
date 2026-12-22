import { describe, expect, it } from "vitest";
import { buildInviteLink, normalizeInviteCode } from "./invite";

describe("normalizeInviteCode", () => {
  it("keeps a code that is already in the canonical form", () => {
    expect(normalizeInviteCode("7F3A-09BC")).toBe("7F3A-09BC");
  });

  it("uppercases, trims and adds the dash", () => {
    expect(normalizeInviteCode("  7f3a09bc ")).toBe("7F3A-09BC");
    expect(normalizeInviteCode("7f3a-09bc")).toBe("7F3A-09BC");
  });

  it("ignores spaces and extra dashes people paste in", () => {
    expect(normalizeInviteCode("7F3A 09BC")).toBe("7F3A-09BC");
    expect(normalizeInviteCode("7F-3A-09-BC")).toBe("7F3A-09BC");
  });

  it("rejects codes of the wrong length", () => {
    expect(normalizeInviteCode("7F3A-09B")).toBeNull();
    expect(normalizeInviteCode("7F3A-09BCD")).toBeNull();
  });

  it("rejects characters that can't appear in a code", () => {
    expect(normalizeInviteCode("7F3A-09B!")).toBeNull();
    expect(normalizeInviteCode("7F3A_09BC")).toBeNull();
    expect(normalizeInviteCode("ÄF3A-09BC")).toBeNull();
  });

  it("rejects empty input", () => {
    expect(normalizeInviteCode("")).toBeNull();
    expect(normalizeInviteCode("   ")).toBeNull();
    expect(normalizeInviteCode(null)).toBeNull();
    expect(normalizeInviteCode(undefined)).toBeNull();
  });
});

describe("buildInviteLink", () => {
  it("joins the origin and the code", () => {
    expect(buildInviteLink("https://groupsplit.vercel.app", "7F3A-09BC")).toBe(
      "https://groupsplit.vercel.app/join/7F3A-09BC",
    );
  });

  it("doesn't double the slash when the origin ends with one", () => {
    expect(buildInviteLink("http://localhost:3000/", "7F3A-09BC")).toBe("http://localhost:3000/join/7F3A-09BC");
  });
});
