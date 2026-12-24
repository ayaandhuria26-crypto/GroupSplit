import { describe, expect, it } from "vitest";
import { readCameFrom } from "./cameFrom";

const ID = "3f2a8c1e-0000-4000-8000-000000000001";

describe("readCameFrom", () => {
  it.each([
    ["/", "Front page"],
    ["/projects", "Your projects"],
    ["/projects/new", "New project"],
    [`/projects/${ID}`, "Project overview"],
    [`/projects/${ID}/tasks`, "Tasks"],
    [`/projects/${ID}/tasks/new`, "Add a task"],
    [`/projects/${ID}/tasks/${ID}/edit`, "Edit a task"],
    [`/projects/${ID}/files`, "Files"],
    ["/settings", "Your account"],
  ])("knows %s as %s", (path, name) => {
    expect(readCameFrom(path)).toEqual({ path, name });
  });

  it("doesn't put an invite code in the page's name", () => {
    expect(readCameFrom("/join/7F3A-09BC")?.name).toBe("Join a project");
  });

  it.each([
    undefined,
    "",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/.//evil.example",
    "/projects/..//evil.example",
    "/projects//evil.example",
    "javascript:alert(1)",
    "/nowhere",
    "/feedback",
  ])("ignores %j", (raw) => {
    expect(readCameFrom(raw)).toBeNull();
  });
});
