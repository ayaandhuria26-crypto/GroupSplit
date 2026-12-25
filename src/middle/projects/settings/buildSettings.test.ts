import { describe, expect, it } from "vitest";
import type { ProjectDetail } from "@/backend/projects/queries";
import { buildSettings, startedProject } from "./buildSettings";

const member = (userId: string | null, name: string | null, joined = true): ProjectDetail["members"][number] => ({
  id: `member-${userId}`,
  userId,
  name,
  role: "member",
  joinedAt: joined ? "2027-01-10T15:00:00Z" : null,
});

const task = (id: string, ownerId: string | null, status: "todo" | "doing" | "done"): ProjectDetail["tasks"][number] => ({
  id,
  title: id,
  status,
  ownerId,
  dueDate: null,
  agreedBy: [],
  size: "M",
});

function project(changes: Partial<ProjectDetail> = {}): ProjectDetail {
  return {
    id: "p1",
    name: "Dust Bowl documentary",
    className: null,
    dueDate: null,
    status: "active",
    inviteCode: "7F3A-09BC",
    createdBy: "maya",
    createdAt: "2027-01-04T15:00:00Z",
    members: [member("maya", "Maya"), member("leo", "Leo")],
    tasks: [],
    files: [],
    ...changes,
  };
}

const settingsFor = (viewerId: string, detail = project(), files: { linkedBy: string | null }[] = []) =>
  buildSettings({ project: detail, files, removed: [], viewerId, viewerIsLast: false });

describe("startedProject", () => {
  it("is true for the person who made the project", () => {
    expect(startedProject(project(), "maya")).toBe(true);
    expect(startedProject(project(), "leo")).toBe(false);
  });

  it("stops being true once they have left", () => {
    expect(startedProject(project({ members: [member("leo", "Leo")] }), "maya")).toBe(false);
  });

  it("is never true when the account was deleted", () => {
    const orphan = project({ createdBy: null, members: [member(null, null), member("leo", "Leo")] });
    expect(startedProject(orphan, "leo")).toBe(false);
  });
});

describe("buildSettings", () => {
  it("counts what the group loses when someone goes", () => {
    const detail = project({
      tasks: [task("a", "leo", "todo"), task("b", "leo", "doing"), task("c", "leo", "done"), task("d", null, "todo")],
    });
    const { people } = settingsFor("maya", detail, [{ linkedBy: "leo" }, { linkedBy: "maya" }, { linkedBy: null }]);

    expect(people.map(({ name, openTasks, trackedFiles }) => ({ name, openTasks, trackedFiles }))).toEqual([
      { name: "Maya", openTasks: 0, trackedFiles: 1 },
      { name: "Leo", openTasks: 2, trackedFiles: 1 },
    ]);
  });

  it("leaves out deleted accounts and people who haven't joined yet", () => {
    const detail = project({ members: [member("maya", "Maya"), member(null, null), member("sam", "Sam", false)] });
    expect(settingsFor("maya", detail).people.map((person) => person.name)).toEqual(["Maya"]);
  });

  it("says whether the project is still open", () => {
    expect(settingsFor("maya").status).toBe("active");
    expect(settingsFor("maya", project({ status: "submitted" })).status).toBe("submitted");
  });

  it("names who can change things, until that person leaves", () => {
    expect(settingsFor("leo")).toMatchObject({ starterName: "Maya", viewerStartedIt: false });
    expect(settingsFor("leo", project({ members: [member("leo", "Leo")] })).starterName).toBeNull();
  });
});
