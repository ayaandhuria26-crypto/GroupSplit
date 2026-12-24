import { describe, expect, it } from "vitest";
import { doneMessage, failedKey, failedMessage } from "./messages";

describe("doneMessage", () => {
  it("says what happens to the tasks of someone who was removed", () => {
    expect(doneMessage("removed")).toMatch(/free for someone else/);
    expect(doneMessage("removed", "active")).toMatch(/free for someone else/);
  });

  it("promises nothing that a closed project can't keep", () => {
    for (const status of ["submitted", "archived"] as const) {
      expect(doneMessage("removed", status)).toBe("They’re out of the project.");
      expect(doneMessage("allowed_back", status)).toMatch(/once this project is open again/);
    }
  });

  it("only knows its own keys", () => {
    expect(doneMessage(undefined)).toBeNull();
    expect(doneMessage("constructor", "submitted")).toBeNull();
    expect(failedMessage("constructor")).toBeNull();
  });
});

describe("failedKey", () => {
  it("tells a project that is turned in apart from not being allowed", () => {
    expect(failedMessage(failedKey("submitted"))).toMatch(/turned in.*take it back/);
    expect(failedMessage(failedKey("archived"))).toMatch(/is archived/);
    expect(failedMessage(failedKey("42501"))).toMatch(/Only the person who started the project/);
    expect(failedKey("XX000")).toBe("unknown");
  });
});
