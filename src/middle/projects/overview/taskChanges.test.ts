import { describe, expect, it } from "vitest";
import type { TaskChangeDetails, TaskChangeEntry } from "@/backend/projects/overview";
import { taskChanges } from "./taskChanges";

// Sam and Kim have left the group, so their names aren't here.
const names = new Map([
  ["me", "Maya Okafor"],
  ["leo", "Leo Ortiz"],
  ["priya", "Priya N"],
]);

function entry(action: string, actorId: string | null, details: TaskChangeDetails): TaskChangeEntry {
  return { id: 1, actorId, action, details: { title: "Slides 4 to 9", ...details }, at: "2026-12-22T18:00:00Z" };
}

function sentence(action: string, actorId: string | null, details: TaskChangeDetails) {
  return taskChanges([entry(action, actorId, details)], names, "me")[0]?.text;
}

describe("a task that changed hands", () => {
  const moved = (actorId: string | null, from: string | null, to: string | null) =>
    sentence("task_reassigned", actorId, { from, to });

  it("says who took it", () => {
    expect(moved("leo", null, "leo")).toBe("Leo Ortiz took “Slides 4 to 9”.");
    expect(moved("leo", "priya", "leo")).toBe("Leo Ortiz took over “Slides 4 to 9” from Priya N.");
  });

  it("says who gave it away", () => {
    expect(moved("leo", "leo", "priya")).toBe("Leo Ortiz passed “Slides 4 to 9” to Priya N.");
    expect(moved("leo", "leo", null)).toBe("Leo Ortiz gave “Slides 4 to 9” back to the group.");
  });

  it("names the person who moved it for somebody else", () => {
    expect(moved("leo", null, "priya")).toBe("Leo Ortiz gave “Slides 4 to 9” to Priya N.");
    expect(moved("leo", "priya", null)).toBe("Leo Ortiz took “Slides 4 to 9” off Priya N’s list.");
    expect(moved("leo", "priya", "me")).toBe("Leo Ortiz moved “Slides 4 to 9” from Priya N to you.");
  });

  it("talks to the viewer as you", () => {
    expect(moved("me", null, "me")).toBe("You took “Slides 4 to 9”.");
    expect(moved("me", "leo", "priya")).toBe("You moved “Slides 4 to 9” from Leo Ortiz to Priya N.");
    expect(moved("leo", "me", null)).toBe("Leo Ortiz took “Slides 4 to 9” off your list.");
  });

  it("handles people who left", () => {
    // Leaving frees your own tasks, so the log says Sam took them off Sam.
    expect(moved("sam", "sam", null)).toBe("A former member gave “Slides 4 to 9” back to the group.");
    // After an account is deleted, who did it is empty.
    expect(moved(null, "sam", null)).toBe("A former member gave “Slides 4 to 9” back to the group.");
    // Removed by Leo, who created the project.
    expect(moved("leo", "sam", null)).toBe("Leo Ortiz took “Slides 4 to 9” off a former member’s list.");
    expect(moved("sam", "leo", "priya")).toBe("A former member moved “Slides 4 to 9” from Leo Ortiz to Priya N.");
  });
});

describe("a project and its class", () => {
  it("says who put it in, and who took it out", () => {
    expect(sentence("class_joined", "leo", { title: "US History" })).toBe("Leo Ortiz put the project in the class “US History”.");
    expect(sentence("class_left", "me", { title: undefined })).toBe("You took the project out of its class.");
    expect(sentence("class_left", "ortiz", { title: undefined, by_teacher: true })).toBe("The teacher took the project out of its class.");
  });
});

describe("a task that was reopened or deleted", () => {
  it("names the owner when somebody else did it", () => {
    expect(sentence("task_reopened", "leo", { owner_id: "leo" })).toBe("Leo Ortiz reopened “Slides 4 to 9”.");
    expect(sentence("task_reopened", "leo", { owner_id: "me" })).toBe("Leo Ortiz reopened your task “Slides 4 to 9”.");
    expect(sentence("task_deleted", "me", { owner_id: "priya", status: "todo" })).toBe(
      "You deleted Priya N’s task “Slides 4 to 9”.",
    );
  });

  it("says when finished work was deleted", () => {
    expect(sentence("task_deleted", "leo", { owner_id: "leo", status: "done" })).toBe(
      "Leo Ortiz deleted “Slides 4 to 9”, which was done.",
    );
  });

  it("doesn't need an owner", () => {
    expect(sentence("task_deleted", "leo", { owner_id: null, status: "todo" })).toBe("Leo Ortiz deleted “Slides 4 to 9”.");
    expect(sentence("task_deleted", "sam", { owner_id: "kim", status: "todo" })).toBe("A former member deleted “Slides 4 to 9”.");
  });
});

describe("taskChanges", () => {
  it("skips changes it doesn't know and rows without a title", () => {
    const entries = [
      entry("weights_changed", "leo", {}),
      { ...entry("task_deleted", "leo", {}), details: {} },
      { ...entry("task_deleted", "leo", {}), id: 7 },
    ];
    expect(taskChanges(entries, names, "me").map((change) => change.id)).toEqual([7]);
  });

  it("keeps the school day and nothing about the time", () => {
    // 11:30 pm on December 22 in Virginia.
    const [change] = taskChanges([{ ...entry("task_deleted", "leo", {}), at: "2026-12-23T04:30:00Z" }], names, "me");
    expect(change).toEqual({ id: 1, text: "Leo Ortiz deleted “Slides 4 to 9”.", day: "2026-12-22" });
  });
});
