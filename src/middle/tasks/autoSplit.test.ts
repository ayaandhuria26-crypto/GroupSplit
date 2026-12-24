import { describe, expect, it } from "vitest";
import { isFree, tasksToSplit } from "./autoSplit";

const task = { id: "t", size: "M", ownerId: null, status: "todo" } as const;

describe("tasksToSplit", () => {
  it("sends the free tasks and what everyone already has", () => {
    expect(
      tasksToSplit([
        { ...task, id: "intro", size: "S" },
        { ...task, id: "poster", size: "L", status: "doing" },
        { ...task, id: "sources", ownerId: "maya" },
        { ...task, id: "outline", ownerId: "leo", status: "done" },
      ]),
    ).toEqual([
      { task_id: "intro", complexity: "Simple", owner: null },
      { task_id: "poster", complexity: "Complex", owner: null },
      { task_id: "sources", complexity: "Moderate", owner: "maya" },
      { task_id: "outline", complexity: "Moderate", owner: "leo" },
    ]);
  });

  it("doesn't give out a task that is already finished", () => {
    const finished = { ...task, status: "done" } as const;
    expect(isFree(finished)).toBe(false);
    expect(tasksToSplit([finished])).toEqual([]);
  });
});
