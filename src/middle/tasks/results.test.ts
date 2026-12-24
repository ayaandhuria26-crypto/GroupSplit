import { describe, expect, it } from "vitest";
import { agreedToAllMessage, movedMessage, quoted, splitMessage, takenMessage } from "./results";

const nothing = { agreed: 0, changed: [], failed: [], deleted: 0 };

describe("agreedToAllMessage", () => {
  it("says how many when everything worked", () => {
    expect(agreedToAllMessage({ ...nothing, agreed: 4 })).toBe("You agreed to 4 tasks.");
    expect(agreedToAllMessage({ ...nothing, agreed: 1 })).toBe("You agreed to 1 task.");
  });

  it("agrees to the rest and names the one that changed", () => {
    expect(agreedToAllMessage({ ...nothing, agreed: 3, changed: ["Write intro"] })).toBe(
      "You agreed to 3 tasks. “Write intro” changed after you opened the page. Check it again, then agree.",
    );
  });

  it("names several that changed, and counts the rest", () => {
    expect(agreedToAllMessage({ ...nothing, agreed: 2, changed: ["Intro", "Poster"] })).toContain(
      "“Intro” and “Poster” changed after you opened the page. Check them again",
    );
    expect(agreedToAllMessage({ ...nothing, agreed: 2, changed: ["A", "B", "C", "D", "E"] })).toContain("“A”, “B” and 3 others changed");
  });

  it("is clear when nothing could be agreed to", () => {
    expect(agreedToAllMessage({ ...nothing, changed: ["Intro"] })).toMatch(/^Nothing was agreed to\. “Intro” changed/);
    expect(agreedToAllMessage(nothing)).toBe("Nothing was agreed to.");
  });

  it("mentions tasks that were deleted or didn't save", () => {
    expect(agreedToAllMessage({ agreed: 1, changed: [], failed: ["Poster"], deleted: 1 })).toBe(
      "You agreed to 1 task. “Poster” didn’t save. Please try again. 1 task was deleted in the meantime.",
    );
  });
});

describe("movedMessage", () => {
  it("says which column the task is in now", () => {
    expect(movedMessage("Intro", "todo", "doing")).toBe("“Intro” is now in Doing.");
    expect(movedMessage("Intro", "doing", "done")).toBe("“Intro” is done.");
    expect(movedMessage("Intro", "done", "doing")).toBe("“Intro” is back in Doing.");
    expect(movedMessage("Intro", "doing", "todo")).toBe("“Intro” is back in To do.");
  });
});

describe("takenMessage", () => {
  it("only mentions agreeing again when there is someone else in the group", () => {
    expect(takenMessage("Intro", 4)).toMatch(/yours now\. Everyone else needs to agree again/);
    expect(takenMessage("Intro", 1)).toBe("“Intro” is yours now.");
  });
});

describe("splitMessage", () => {
  const people = [
    { userId: "maya", name: "you" },
    { userId: "leo", name: "Leo" },
    { userId: "sam", name: "Sam" },
  ];

  it("says who got how many", () => {
    expect(splitMessage(["leo", "maya", "leo"], people)).toBe(
      "3 tasks shared out: 1 for you and 2 for Leo. Everyone else needs to agree to them.",
    );
    expect(splitMessage(["sam"], people)).toBe("1 task shared out: 1 for Sam. Everyone else needs to agree to it.");
  });

  it("names everybody, also in a big group", () => {
    const group = ["A", "B", "C", "D", "E"].map((name) => ({ userId: name, name }));
    expect(splitMessage(["A", "B", "C", "D", "E"], group)).toContain("1 for A, 1 for B, 1 for C, 1 for D and 1 for E.");
  });

  it("is clear when somebody else was faster", () => {
    expect(splitMessage([], people)).toBe("Someone else just took those tasks.");
  });
});

describe("quoted", () => {
  it("cuts long names", () => {
    expect(quoted("Intro")).toBe("“Intro”");
    expect(quoted("x".repeat(200))).toBe(`“${"x".repeat(60)}…”`);
  });
});
