import { describe, expect, it } from "vitest";
import { closedProjectMessage, friendlyTaskError, GENERIC_TASK_ERROR } from "./errors";

describe("task error messages", () => {
  it("maps the codes the task rules raise", () => {
    expect(friendlyTaskError("P0002")).toMatch(/no longer exists/);
    expect(friendlyTaskError("23514")).toMatch(/joined the project/);
    expect(friendlyTaskError("42501")).toMatch(/can’t make that change/);
    expect(friendlyTaskError("GS405")).toMatch(/teacher set this task’s size/);
    expect(friendlyTaskError("GS409")).toMatch(/changed after you opened the page/);
    expect(friendlyTaskError("GS423")).toMatch(/finished/);
  });

  it("falls back to a generic message for anything else", () => {
    expect(friendlyTaskError("XX000")).toBe(GENERIC_TASK_ERROR);
    expect(friendlyTaskError(undefined)).toBe(GENERIC_TASK_ERROR);
  });

  it("says why a closed project can't change", () => {
    expect(closedProjectMessage("submitted")).toMatch(/is submitted/);
    expect(closedProjectMessage("archived")).toMatch(/is archived/);
  });
});
