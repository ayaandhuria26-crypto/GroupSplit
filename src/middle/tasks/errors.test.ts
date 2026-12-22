import { describe, expect, it } from "vitest";
import { errorKeyFor, friendlyTaskError, GENERIC_TASK_ERROR, messageForErrorKey } from "./errors";

describe("task error messages", () => {
  it("maps the codes the task rules raise", () => {
    expect(friendlyTaskError("P0002")).toMatch(/no longer exists/);
    expect(friendlyTaskError("23514")).toMatch(/joined the project/);
    expect(friendlyTaskError("42501")).toMatch(/can't make that change/);
  });

  it("falls back to a generic message for anything else", () => {
    expect(friendlyTaskError("XX000")).toBe(GENERIC_TASK_ERROR);
    expect(friendlyTaskError(undefined)).toBe(GENERIC_TASK_ERROR);
  });

  it("round-trips quick-action error keys", () => {
    for (const code of ["P0002", "42501", "23514", "XX000", undefined]) {
      expect(messageForErrorKey(errorKeyFor(code))).toBe(friendlyTaskError(code));
    }
  });

  it("ignores unknown or missing keys from the URL", () => {
    expect(messageForErrorKey(undefined)).toBeNull();
    expect(messageForErrorKey("<script>")).toBeNull();
  });
});
