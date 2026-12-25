import { describe, expect, it } from "vitest";
import { mentionedIn, mentionNames, messageParts } from "./text";

const maya = { userId: "maya", name: "Maya Lopez" };
const leo = { userId: "leo", name: "Leo Park" };
const ann = { userId: "ann", name: "Ann Li" };
const anna = { userId: "anna", name: "Anna Weiss" };
const group = [maya, leo, ann, anna];

describe("mentionNames", () => {
  it("uses first names, and full names when two people share one", () => {
    expect(mentionNames([maya, { userId: "maya2", name: "Maya Chen" }, leo]).map(({ name }) => name)).toEqual([
      "Maya Lopez",
      "Maya Chen",
      "Leo",
    ]);
  });
});

describe("mentionedIn", () => {
  it("finds people however the name is written", () => {
    expect(mentionedIn("@leo can you check this, @Maya?", group)).toEqual(["maya", "leo"]);
    expect(mentionedIn("@Maya Lopez wrote it", group)).toEqual(["maya"]);
  });

  it("doesn't mix up Ann and Anna", () => {
    expect(mentionedIn("@Anna", group)).toEqual(["anna"]);
    expect(mentionedIn("@Ann.", group)).toEqual(["ann"]);
  });

  it("knows @everyone", () => {
    expect(mentionedIn("@everyone look", group)).toHaveLength(4);
  });

  it("ignores email addresses and names without an @", () => {
    expect(mentionedIn("Leo, write to me@leo.test", group)).toEqual([]);
  });

  it("copes with signs in a name", () => {
    const odd = { userId: "odd", name: "J.(R) Smith" };
    expect(mentionedIn("@J.(R) hi", [odd, leo])).toEqual(["odd"]);
  });
});

describe("messageParts", () => {
  it("splits a message into text, names and links", () => {
    expect(messageParts("Hi @Leo, see https://example.com/a?b=1.", group)).toEqual([
      { type: "text", text: "Hi " },
      { type: "mention", text: "@Leo" },
      { type: "text", text: ", see " },
      { type: "link", text: "https://example.com/a?b=1", href: "https://example.com/a?b=1" },
      { type: "text", text: "." },
    ]);
  });

  it.each([
    ["https://en.wikipedia.org/wiki/Mercury_(planet)", ""],
    ["https://en.wikipedia.org/wiki/Mercury_(planet)", ")."],
    ["https://example.com/a", ")"],
    ["https://example.com/a", "?!"],
  ])("keeps a bracket that belongs to the link: %s then %j", (href, after) => {
    const parts = messageParts(`(see ${href}${after}`, group);
    expect(parts[1]).toEqual({ type: "link", text: href, href });
    expect(parts[2]?.text ?? "").toBe(after);
  });

  it("only links web addresses", () => {
    for (const body of ["javascript:alert(1)", "data:text/html,x", "file:///c:/x"]) {
      expect(messageParts(body, group)).toEqual([{ type: "text", text: body }]);
    }
  });

  it("never loses a letter", () => {
    const body = "a https://x.test/@Leo b\n\n@Ann @everyone https:// c";
    expect(messageParts(body, group).map(({ text }) => text).join("")).toBe(body);
  });
});
