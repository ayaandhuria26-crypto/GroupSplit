import { describe, expect, it } from "vitest";
import { missingSignalText, sizeSourceText, workSentence } from "./sentences";
import type { TaskTally } from "./types";

const tasks = (total: number, done: number, onTime = done, notAgreed = 0): TaskTally => ({ total, done, onTime, notAgreed });

describe("workSentence", () => {
  it("puts words and tasks together", () => {
    expect(workSentence({ percent: 42, words: 420, tasks: tasks(4, 4) })).toBe(
      "Wrote 42% of the group’s words and finished 4 of 4 tasks, all on time.",
    );
    expect(workSentence({ percent: 20, words: 200, tasks: tasks(3, 2, 1) })).toBe(
      "Wrote 20% of the group’s words and finished 2 of 3 tasks, 1 on time.",
    );
    expect(workSentence({ percent: 9, words: 90, tasks: tasks(1, 1) })).toBe(
      "Wrote 9% of the group’s words and finished 1 of 1 task, on time.",
    );
  });

  it("says it when everything was late", () => {
    expect(workSentence({ percent: 9, words: 90, tasks: tasks(2, 1, 0) })).toContain("finished 1 of 2 tasks, after it was due.");
    expect(workSentence({ percent: 9, words: 90, tasks: tasks(2, 2, 0) })).toContain("finished 2 of 2 tasks, all after they were due.");
  });

  it("stays neutral when there is little to say", () => {
    expect(workSentence({ percent: 0, words: 0, tasks: tasks(2, 0) })).toBe("No words in the linked files. 0 of 2 tasks finished.");
    expect(workSentence({ percent: 0, words: 0, tasks: tasks(0, 0) })).toBe("No words in the linked files. No tasks.");
    expect(workSentence({ percent: 0, words: 2, tasks: tasks(1, 0) })).toBe(
      "Wrote less than 1% of the group’s words. 0 of 1 task finished.",
    );
    expect(workSentence({ percent: 0, words: 0, tasks: tasks(2, 2) })).toBe(
      "Finished 2 of 2 tasks, all on time. No words in the linked files.",
    );
  });

  it("leaves the writing out while nobody has written anything", () => {
    expect(workSentence({ percent: null, words: 0, tasks: tasks(2, 1) })).toBe("Finished 1 of 2 tasks, on time.");
    expect(workSentence({ percent: null, words: 0, tasks: tasks(0, 0) })).toBe("No tasks.");
  });

  it("explains why a finished task doesn’t count", () => {
    expect(workSentence({ percent: null, words: 0, tasks: tasks(1, 1, 1, 1) })).toBe(
      "Finished 1 of 1 task, on time. It doesn’t count, because not everyone agreed to it.",
    );
    expect(workSentence({ percent: 10, words: 50, tasks: tasks(3, 3, 3, 1) })).toBe(
      "Wrote 10% of the group’s words and finished 3 of 3 tasks, all on time. 1 of them doesn’t count, because not everyone agreed to it.",
    );
    expect(workSentence({ percent: 10, words: 50, tasks: tasks(3, 3, 3, 2) })).toContain(
      "2 of them don’t count, because not everyone agreed to them.",
    );
  });
});

describe("missingSignalText", () => {
  const group = (size: number, raters: number, ratingsOn = true) => ({
    ratingsOn,
    raters,
    members: ["a", "b", "c", "d"].slice(0, size),
  });

  it("gives the reason why ratings are left out", () => {
    expect(missingSignalText("peer", group(4, 4, false))).toBe("Ratings are turned off for this project.");
    expect(missingSignalText("peer", group(2, 0))).toBe("Ratings need at least three people.");
    expect(missingSignalText("peer", group(4, 3))).toBe("Not everyone has rated their teammates.");
    expect(missingSignalText("peer", group(3, 3))).toContain("only your teacher gets to see this");
  });
});

describe("sizeSourceText", () => {
  it("names one source, or counts several", () => {
    expect(sizeSourceText({})).toBeNull();
    expect(sizeSourceText({ group_agreed: 5 })).toBe("Task sizes came from the group.");
    expect(sizeSourceText({ group_agreed: 3, rubric: 2 })).toBe("Task sizes came from the group (3) and the teacher’s rubric (2).");
  });
});
