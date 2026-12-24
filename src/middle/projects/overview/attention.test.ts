import { describe, expect, it } from "vitest";
import { trackingStatus } from "@/middle/files/tracking";
import { attentionItems } from "./attention";
import { task } from "./testData";

const ME = "me";
const today = "2027-01-10";

const tracked = { title: "Script", tracking: trackingStatus("2027-01-10T15:00:00Z", null) };
const untracked = (title: string, reason: string) => ({ title, tracking: trackingStatus(null, reason) });

function items(overrides: Partial<Parameters<typeof attentionItems>[0]>) {
  return attentionItems({
    projectId: "p1",
    openTasks: [],
    files: [tracked],
    viewerId: ME,
    today,
    ...overrides,
  });
}

// Nothing about this task needs anyone.
const fine = task({ id: "fine", ownerId: ME, agreedBy: [ME], dueDate: "2027-01-20" });

describe("attentionItems", () => {
  it("is empty when everything is fine", () => {
    expect(items({ openTasks: [fine] })).toEqual([]);
    expect(items({ openTasks: [] })).toEqual([]);
  });

  it("points out tasks past their date, but not ones due today", () => {
    const tasks = [
      { ...fine, id: "late", title: "Sources", dueDate: "2027-01-09" },
      { ...fine, id: "today", dueDate: today },
      { ...fine, id: "undated", dueDate: null },
    ];
    expect(items({ openTasks: tasks })).toEqual([
      { title: "1 task is past its due date", detail: "“Sources”", href: "/projects/p1/tasks#task-late" },
    ]);
  });

  it("points out tasks nobody has taken", () => {
    const tasks = [
      { ...fine, id: "a", title: "Voiceover", ownerId: null },
      { ...fine, id: "b", title: "Bibliography", ownerId: null },
    ];
    expect(items({ openTasks: tasks })).toEqual([
      {
        title: "2 tasks still need someone",
        detail: "“Voiceover” and “Bibliography”",
        href: "/projects/p1/tasks#task-a",
      },
    ]);
  });

  it("asks only the viewer for their own agreement", () => {
    const tasks = ["A", "B", "C", "D"].map((title) => ({ ...fine, id: title, title, agreedBy: ["leo"] }));
    expect(items({ openTasks: tasks })).toEqual([
      {
        title: "4 tasks are waiting for you to agree",
        detail: "“A”, “B” and 2 more",
        href: "/projects/p1/tasks?show=agree",
      },
    ]);
    expect(items({ openTasks: tasks, viewerId: "leo" })).toEqual([]);
  });

  it("groups files that aren't tracked by what's wrong", () => {
    const files = [
      untracked("Script", "google_disconnected"),
      tracked,
      untracked("Slides", "google_disconnected"),
      untracked("Notes", "file_unavailable"),
    ];
    const result = items({ files });
    expect(result.map((item) => item.title)).toEqual(["Check “Script” and “Slides”", "Check “Notes”"]);
    expect(result[0].detail).toContain("Not tracked right now");
    expect(result[0].href).toBe("/projects/p1/files");
  });

  it("leaves a file alone while it waits for its first check", () => {
    expect(items({ files: [{ title: "New", tracking: trackingStatus(null, null) }] })).toEqual([]);
  });

  it("puts lost tracking first, then late tasks, then the rest", () => {
    const tasks = [task({ id: "x", title: "Sources", dueDate: "2027-01-02" })];
    const titles = items({ openTasks: tasks, files: [untracked("Script", "file_too_large")] }).map((item) => item.title);
    expect(titles).toEqual([
      "Check “Script”",
      "1 task is past its due date",
      "1 task still needs someone",
      "1 task is waiting for you to agree",
    ]);
  });
});
