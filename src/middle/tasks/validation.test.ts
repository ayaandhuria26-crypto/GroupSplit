import { describe, expect, it } from "vitest";
import { isTaskSize, isTaskStatus, parseSeenTasks, TASK_TITLE_MAX, validateTask } from "./validation";

const ALICE = "11111111-1111-1111-1111-111111111111";
const BOB = "22222222-2222-2222-2222-222222222222";
const MEMBERS = [ALICE, BOB];

const valid = { title: "Draw the cell", description: "", size: "M", ownerId: ALICE, dueDate: "2027-02-01" };

describe("validateTask", () => {
  it("accepts a complete task and tidies whitespace", () => {
    const result = validateTask({ ...valid, title: "  Draw   the cell ", description: "  Line one\r\nLine two  " }, MEMBERS);
    expect(result).toEqual({
      ok: true,
      value: { title: "Draw the cell", description: "Line one\nLine two", size: "M", ownerId: ALICE, dueDate: "2027-02-01" },
    });
  });

  it("treats empty owner, description and due date as not set", () => {
    const result = validateTask({ ...valid, ownerId: "", dueDate: "  " }, MEMBERS);
    expect(result).toEqual({
      ok: true,
      value: { title: "Draw the cell", description: null, size: "M", ownerId: null, dueDate: null },
    });
  });

  it("requires a title", () => {
    const result = validateTask({ ...valid, title: "   " }, MEMBERS);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.title).toBeDefined();
  });

  it("limits the title length", () => {
    const result = validateTask({ ...valid, title: "x".repeat(TASK_TITLE_MAX + 1) }, MEMBERS);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.title).toMatch(/200/);
  });

  it("rejects sizes other than S, M and L", () => {
    for (const size of ["XL", "s", "", undefined]) {
      const result = validateTask({ ...valid, size }, MEMBERS);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors.size).toBeDefined();
    }
  });

  it("only lets joined members own a task", () => {
    const result = validateTask({ ...valid, ownerId: "33333333-3333-3333-3333-333333333333" }, MEMBERS);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.ownerId).toBeDefined();
  });

  it("rejects impossible dates", () => {
    const result = validateTask({ ...valid, dueDate: "2027-02-30" }, MEMBERS);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.dueDate).toBeDefined();
  });

  it("reports every problem at once", () => {
    const result = validateTask({ title: "", description: "", size: "Z", ownerId: "nobody", dueDate: "soon" }, MEMBERS);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(["dueDate", "ownerId", "size", "title"]);
  });
});

describe("parseSeenTasks", () => {
  it("reads each task's id and the version that was on the screen", () => {
    expect(parseSeenTasks([`${ALICE}:1`, `${BOB}:12`])).toEqual([
      { taskId: ALICE, version: 1 },
      { taskId: BOB, version: 12 },
    ]);
  });

  it("skips anything that isn't a task id and a whole number", () => {
    const junk = ["", ALICE, `${ALICE}:`, `${ALICE}:-1`, `${ALICE}:1.5`, `${ALICE}:abc`, "not-an-id:1", null, 7];
    expect(parseSeenTasks(junk)).toEqual([]);
  });

  it("keeps a repeated task once", () => {
    expect(parseSeenTasks([`${ALICE}:1`, `${ALICE}:1`])).toEqual([{ taskId: ALICE, version: 1 }]);
  });
});

describe("size and status guards", () => {
  it("recognise only the allowed values", () => {
    expect(["S", "M", "L"].every(isTaskSize)).toBe(true);
    expect(isTaskSize("XL")).toBe(false);
    expect(["todo", "doing", "done"].every(isTaskStatus)).toBe(true);
    expect(isTaskStatus("blocked")).toBe(false);
    expect(isTaskStatus(undefined)).toBe(false);
  });
});
