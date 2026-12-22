import { describe, expect, it } from "vitest";
import { friendlyProjectError, GENERIC_ERROR } from "./errors";

describe("friendlyProjectError", () => {
  it("explains a wrong or archived invite code", () => {
    expect(friendlyProjectError("P0002")).toMatch(/doesn't match an active project/);
  });

  it("asks the user to sign in again when the session is gone", () => {
    expect(friendlyProjectError("42501")).toMatch(/Sign in again/);
  });

  it("falls back to a generic message for unknown or missing codes", () => {
    expect(friendlyProjectError("XX000")).toBe(GENERIC_ERROR);
    expect(friendlyProjectError(undefined)).toBe(GENERIC_ERROR);
  });
});
