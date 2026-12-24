import { describe, expect, it } from "vitest";
import { closedProjectMessage } from "./closed";

describe("closedProjectMessage", () => {
  it("says that a project is turned in, and how to change something after all", () => {
    expect(closedProjectMessage("submitted", "tasks")).toBe(
      "This project is turned in, so its tasks can’t be changed. Your group can take it back for 30 days, on the Submit page.",
    );
  });

  it("promises nothing about an archived project", () => {
    expect(closedProjectMessage("archived", "details")).toBe("This project is archived, so its details can’t be changed.");
  });
});
