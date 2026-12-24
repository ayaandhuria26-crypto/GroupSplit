import { describe, expect, it } from "vitest";
import { summarizeLinks } from "./linkSummary";

const linked = (name: string) => ({ name, problem: null });
const viewOnly = (name: string) => ({ name, problem: "cannot_edit" as const });

describe("summarizeLinks", () => {
  it("names a single linked file and counts several", () => {
    expect(summarizeLinks([linked("Essay")])).toEqual([{ tone: "good", text: "Linked “Essay”." }]);
    expect(summarizeLinks([linked("Essay"), linked("Slides")])).toEqual([{ tone: "good", text: "Linked 2 files." }]);
  });

  it("explains by name what wasn't linked", () => {
    expect(summarizeLinks([linked("Essay"), viewOnly("Notes"), linked("Slides")])).toEqual([
      { tone: "good", text: "Linked 2 files." },
      {
        tone: "problem",
        text: "“Notes” wasn’t linked because you can only view it.",
        fix: "Ask the owner for edit access, then link again.",
      },
    ]);
  });

  it("puts files with the same problem in one sentence", () => {
    const lines = summarizeLinks([viewOnly("A"), { name: "Budget", problem: "unsupported_type" }, viewOnly("B")]);
    expect(lines.map((line) => line.text)).toEqual([
      "“Budget” wasn’t linked because it isn’t a Google Doc or Google Slides.",
      "“A” and “B” weren’t linked because you can only view them.",
    ]);
  });

  it("doesn't treat an already linked file as a problem", () => {
    expect(summarizeLinks([{ name: "Essay", problem: "already_linked" }])).toEqual([
      { tone: "plain", text: "“Essay” was already linked." },
    ]);
  });

  it("shortens very long titles without cutting an emoji in half", () => {
    const [line] = summarizeLinks([linked("🌋".repeat(80))]);
    expect(line.text).toBe(`Linked “${"🌋".repeat(59)}…”.`);
  });
});
