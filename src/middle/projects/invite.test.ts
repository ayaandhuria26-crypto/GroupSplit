import { describe, expect, it } from "vitest";
import { buildInviteLink, findInviteCode, normalizeInviteCode, tidyTypedCode } from "./invite";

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

  it("accepts the longer dashes that phones put in", () => {
    expect(normalizeInviteCode("7F3A\u201309BC")).toBe("7F3A-09BC");
    expect(normalizeInviteCode("7F3A\u2014 09BC")).toBe("7F3A-09BC");
  });

  it("reads the letter O as zero, and I or L as one", () => {
    expect(normalizeInviteCode("7F3A-O9BC")).toBe("7F3A-09BC");
    expect(normalizeInviteCode("il0a-09bc")).toBe("110A-09BC");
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

describe("findInviteCode", () => {
  it.each([
    ["a code", "7f3a 09bc"],
    ["a link", "https://groupsplit.example/join/7F3A-09BC"],
    ["a link with no dash and a query", "http://localhost:3000/join/7f3a09bc?utm_source=chat"],
    ["a link at the end of a sentence", "Join us: https://groupsplit.example/join/7F3A-09BC."],
    ["a code inside a message", "hey the code is 7F3A-09BC, join pls"],
  ])("finds it in %s", (_what, text) => {
    expect(findInviteCode(text)).toBe("7F3A-09BC");
  });

  it("isn't fooled by the rest of a link", () => {
    expect(findInviteCode("https://cafe-beef.example/join/7F3A-09BC")).toBe("7F3A-09BC");
  });

  it.each([
    "",
    "hello",
    "https://groupsplit.example/join/7F3A-09BCD",
    // The address of a project page, not an invite.
    "http://localhost:3000/projects/a1000000-0000-4000-8000-000000000001",
  ])("finds nothing in %j", (text) => {
    expect(findInviteCode(text)).toBeNull();
  });
});

describe("tidyTypedCode", () => {
  // Plays back someone typing one character at a time.
  const type = (keys: string) => [...keys].reduce((box, key) => tidyTypedCode(box + key), "");

  it("adds the dash when the fifth character arrives, and not before", () => {
    expect(type("7f3a")).toBe("7f3a");
    expect(type("7f3a0")).toBe("7f3a-0");
    expect(type("7f3a09bc")).toBe("7f3a-09bc");
  });

  it("doesn't double a dash or space someone types themselves", () => {
    expect(type("7F3A-09BC")).toBe("7F3A-09BC");
    expect(type("7F3A 09BC")).toBe("7F3A 09BC");
  });

  it("never throws away what was typed", () => {
    expect(type("7F3A-09BCD")).toBe("7F3A-09BCD");
    expect(type("7F3A_09BC")).toBe("7F3A_09BC");
  });

  it("shrinks a pasted link or message to its code", () => {
    expect(tidyTypedCode("https://groupsplit.example/join/7f3a-09bc")).toBe("7F3A-09BC");
    expect(tidyTypedCode("the code is 7F3A-09BC")).toBe("7F3A-09BC");
    expect(tidyTypedCode("https://example.com/something")).toBe("https://example.com/something");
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
