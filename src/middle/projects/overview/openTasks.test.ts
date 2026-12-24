import { describe, expect, it } from "vitest";
import { openTasksByDate } from "./openTasks";
import { task } from "./testData";

describe("openTasksByDate", () => {
  it("puts the soonest date first and tasks without a date last", () => {
    const tasks = [
      task({ id: "undated-1" }),
      task({ id: "later", dueDate: "2027-02-01" }),
      task({ id: "undated-2" }),
      task({ id: "late", dueDate: "2026-12-30" }),
      task({ id: "soon", dueDate: "2027-01-05" }),
    ];
    expect(openTasksByDate(tasks).map((t) => t.id)).toEqual(["late", "soon", "later", "undated-1", "undated-2"]);
  });

  it("keeps the order they were added in when dates are the same", () => {
    const tasks = [task({ id: "first", dueDate: "2027-01-05" }), task({ id: "second", dueDate: "2027-01-05" })];
    expect(openTasksByDate(tasks).map((t) => t.id)).toEqual(["first", "second"]);
  });

  it("leaves out finished tasks, whoever owns the rest", () => {
    const tasks = [
      task({ id: "done", status: "done", dueDate: "2027-01-01" }),
      task({ id: "mine", ownerId: "me", status: "doing" }),
      task({ id: "nobody", ownerId: null }),
    ];
    expect(openTasksByDate(tasks).map((t) => t.id)).toEqual(["mine", "nobody"]);
  });

  it("doesn't reorder the list it was given", () => {
    const tasks = [task({ id: "b", dueDate: "2027-01-09" }), task({ id: "a", dueDate: "2027-01-01" })];
    openTasksByDate(tasks);
    expect(tasks.map((t) => t.id)).toEqual(["b", "a"]);
  });
});
