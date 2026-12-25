import { describe, expect, it } from "vitest";
import { givenText, parseGiven, splitPlan } from "./split";

const members = [{ userId: "maya" }, { userId: "leo" }, { userId: "sam" }];
const task = (id: string, size: "S" | "M" | "L", ownerId: string | null = null) => ({ id, title: id, size, ownerId });

describe("splitPlan", () => {
  it("says who gets what, and how many points they have before and after", () => {
    const tasks = [task("intro", "M", "maya"), task("poster", "L"), task("photos", "S")];
    expect(splitPlan(tasks, members, { poster: "leo", photos: "sam" })).toEqual([
      { userId: "maya", before: 2, after: 2, tasks: [] },
      { userId: "leo", before: 0, after: 3, tasks: [{ id: "poster", title: "poster", size: "L" }] },
      { userId: "sam", before: 0, after: 1, tasks: [{ id: "photos", title: "photos", size: "S" }] },
    ]);
  });
});

describe("parseGiven", () => {
  const given = { taskId: "11111111-1111-4111-8111-111111111111", userId: "22222222-2222-4222-8222-222222222222" };

  it("reads back what the page showed", () => {
    expect(parseGiven([givenText(given)])).toEqual([given]);
  });

  it("leaves out anything else", () => {
    expect(parseGiven(["", "a:b", given.taskId, `${given.taskId}:`, null, 7])).toEqual([]);
  });
});
