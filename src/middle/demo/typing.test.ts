import { describe, expect, it } from "vitest";
import { moved, pasted, removed, reworded, typed, type Step } from "./typing";

// The text after each check.
function play(start: string, ...steps: Step[]): string[] {
  let text = start;
  return steps.flatMap((step) => step.changes.map((change) => (text = change(text))));
}

const sentence = (words: number) => `${Array(words).fill("word").join(" ")}.`;

describe("typing", () => {
  it("saves a long text in several copies, up to the end of a sentence", () => {
    const text = `Heading\n${sentence(40)} ${sentence(30)}\n${sentence(20)}`;
    expect(play("Title", typed(1, "15:00", ["owen"], text))).toEqual([
      `Title\nHeading\n${sentence(40)} ${sentence(30)}`,
      `Title\n${text}`,
    ]);
  });

  it("keeps typing in the same place", () => {
    const copies = play("One\nTwo\nThree", typed(1, "15:00", ["owen"], `${sentence(70)} ${sentence(70)}`, "Two"));
    expect(copies).toEqual([`One\nTwo\n${sentence(70)}\nThree`, `One\nTwo\n${sentence(70)} ${sentence(70)}\nThree`]);
  });

  it("puts pasted text there all at once", () => {
    expect(play("Title", pasted(1, "15:00", ["owen"], `${sentence(90)} ${sentence(90)}`))).toHaveLength(1);
  });

  it("moves, removes and rewords", () => {
    const copies = play(
      "One\nTwo\nThree\nFour",
      moved(1, "15:00", ["owen"], { from: "Two", to: "Three", above: "One" }),
      removed(1, "15:02", ["owen"], "Three"),
      reworded(1, "15:04", ["owen"], "Four", "Five"),
    );
    expect(copies).toEqual(["Two\nThree\nOne\nFour", "Two\nOne\nFour", "Two\nOne\nFive"]);
  });

  it("stops when a step doesn’t fit the text", () => {
    expect(() => play("One\nOne", reworded(1, "15:00", ["owen"], "One", "Two"))).toThrow("exactly once");
    expect(() => play("One", reworded(1, "15:00", ["owen"], "Two", "Three"))).toThrow("exactly once");
    expect(() => play("One", removed(1, "15:00", ["owen"], "Two"))).toThrow("No line starts with “Two”");
  });
});
