import { describe, expect, it } from "vitest";
import { agreedToAllMessage, movedMessage, quoted, splitMessage, takenMessage, undoneMessage } from "./results";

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
  it("says how many, and what comes next", () => {
    expect(splitMessage(3, 3)).toBe("3 tasks shared out. Everyone else needs to agree to them.");
    expect(splitMessage(1, 1)).toBe("1 task shared out. Everyone else needs to agree to it.");
  });

  it("is clear when somebody else was faster", () => {
    expect(splitMessage(0, 2)).toBe("Someone else just took those tasks.");
    expect(splitMessage(1, 2)).toContain("1 task changed in the meantime, so check the board.");
  });
});

describe("undoneMessage", () => {
  it("says what is free again, and what stayed", () => {
    expect(undoneMessage(1, 1)).toBe("Undone. Nobody has that task now.");
    expect(undoneMessage(3, 3)).toBe("Undone. Nobody has those 3 tasks now.");
    expect(undoneMessage(3, 4)).toBe(
      "Undone. Nobody has those 3 tasks now. 1 task stayed, because somebody already started or changed it.",
    );
    expect(undoneMessage(0, 2)).toMatch(/^Nothing was undone/);
  });
});

describe("quoted", () => {
  it("cuts long names", () => {
    expect(quoted("Intro")).toBe("“Intro”");
    expect(quoted("x".repeat(200))).toBe(`“${"x".repeat(60)}…”`);
  });
});
