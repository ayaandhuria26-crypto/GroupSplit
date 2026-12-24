import { describe, expect, it } from "vitest";
import type { OwnRows } from "@/backend/account/queries";
import { buildMyData } from "./myData";

const MAYA = { id: "11111111-1111-1111-1111-111111111111", email: "maya@mail.test" };
const LEO = { id: "22222222-2222-2222-2222-222222222222", email: "leo@mail.test", name: "Leo Park" };
const NOW = new Date("2026-12-23T18:00:00Z");

const EMPTY: OwnRows = { profile: null, memberships: [], tasks: [], files: [], edits: [], taskChanges: [] };

const membership = (personId: string, projectId: string, name: string, createdBy: string | null) => ({
  user_id: personId,
  project_id: projectId,
  joined_at: "2026-12-20T15:00:00Z",
  project: { name, class_name: "APUSH", due_date: "2027-01-15", status: "active", created_by: createdBy },
});
const task = (ownerId: string | null, title: string, projectId = "p1"): OwnRows["tasks"][number] => ({
  owner_id: ownerId,
  project_id: projectId,
  title,
  description: null,
  size: "M",
  status: "doing",
  due_date: null,
  created_at: "2026-12-20T16:00:00Z",
  completed_at: null,
});
const file = (linkedBy: string | null, title: string) => ({
  linked_by: linkedBy,
  project_id: "p1",
  title,
  mime_type: "application/vnd.google-apps.document",
  external_id: "doc-id",
  linked_at: "2026-12-20T17:00:00Z",
});
const edit = (personId: string | null, type: string, size: number, projectId = "p1") => ({
  user_id: personId,
  project_id: projectId,
  type,
  occurred_at: "2026-12-21T10:00:00Z",
  size_of_change: size,
  file: projectId === "p1" ? { title: "Script" } : null,
});
const taskChange = (actorId: string | null, action: string, title: string) => ({
  actor_id: actorId,
  project_id: "p1",
  action,
  created_at: "2026-12-22T10:00:00Z",
  details: { title, from: LEO.id, to: MAYA.id, owner_id: LEO.id },
});

const build = (rows: Partial<OwnRows>) =>
  buildMyData({ user: MAYA, rows: { ...EMPTY, ...rows }, drive: { connected: false }, now: NOW });

describe("buildMyData", () => {
  it("writes someone's data in plain words", () => {
    const data = buildMyData({
      user: MAYA,
      rows: {
        profile: { name: "Maya Chen", role: "student", created_at: "2026-12-20T14:00:00Z" },
        memberships: [membership(MAYA.id, "p1", "Civil War podcast", MAYA.id)],
        tasks: [task(MAYA.id, "Write the intro")],
        files: [file(MAYA.id, "Script")],
        edits: [edit(MAYA.id, "edit", 120)],
        taskChanges: [taskChange(MAYA.id, "task_reopened", "Write the intro")],
      },
      drive: { connected: true, connectedAt: new Date("2026-12-20T14:05:00Z"), tokenExpiresAt: null },
      now: NOW,
    });

    expect(data.madeAt).toBe("2026-12-23T18:00:00.000Z");
    expect(data.you).toEqual({
      name: "Maya Chen",
      email: "maya@mail.test",
      accountType: "student",
      firstSignedInAt: "2026-12-20T14:00:00Z",
    });
    expect(data.googleDrive).toEqual({ connected: true, connectedAt: "2026-12-20T14:05:00.000Z" });
    expect(data.projects).toEqual([
      {
        name: "Civil War podcast",
        class: "APUSH",
        dueDate: "2027-01-15",
        status: "active",
        startedByYou: true,
        joinedAt: "2026-12-20T15:00:00Z",
      },
    ]);
    expect(data.tasks[0]).toMatchObject({ project: "Civil War podcast", title: "Write the intro", size: "Medium", status: "Doing" });
    expect(data.linkedFiles[0]).toMatchObject({
      title: "Script",
      type: "Google Doc",
      link: "https://docs.google.com/document/d/doc-id/edit",
    });
    expect(data.edits[0]).toMatchObject({ file: "Script", what: "Changed the text", charactersChanged: 120 });
    expect(data.changesToTasks[0]).toMatchObject({ task: "Write the intro", what: "Reopened a finished task" });
  });

  it("drops every row that belongs to someone else", () => {
    const data = build({
      memberships: [membership(MAYA.id, "p1", "Podcast", LEO.id), membership(LEO.id, "p2", "Leo's other project", LEO.id)],
      tasks: [task(LEO.id, "Leo's task"), task(null, "Nobody's task"), task(MAYA.id, "Maya's task")],
      files: [file(LEO.id, "Leo's file"), file(null, "A former member's file")],
      edits: [edit(LEO.id, "edit", 999), edit(null, "edit", 888)],
      taskChanges: [taskChange(LEO.id, "task_deleted", "Leo deleted this"), taskChange(null, "task_deleted", "Unknown")],
    });

    expect(data.projects.map((project) => project.name)).toEqual(["Podcast"]);
    expect(data.projects[0].startedByYou).toBe(false);
    expect(data.tasks.map(({ title }) => title)).toEqual(["Maya's task"]);
    expect(data.linkedFiles).toEqual([]);
    expect(data.edits).toEqual([]);
    expect(data.changesToTasks).toEqual([]);
  });

  it("has no teammate, no ids and no invite code anywhere in the file", () => {
    // Extra columns, as if a query one day asks for more than it should.
    const nosyTask = { ...task(MAYA.id, "Mine"), agreed_by: [MAYA.id, LEO.id], owner: { name: LEO.name } };
    const nosyMembership = membership(MAYA.id, "p1", "Podcast", LEO.id);
    const text = JSON.stringify(
      build({
        memberships: [
          {
            ...nosyMembership,
            project: Object.assign(nosyMembership.project, {
              invite_code: "7F3A-09BC",
              members: [{ name: LEO.name, email: LEO.email }],
            }),
          },
        ],
        tasks: [nosyTask],
        taskChanges: [taskChange(MAYA.id, "task_reassigned", "Mine")],
      }),
    );

    for (const secret of [LEO.id, LEO.name, LEO.email, MAYA.id, "7F3A-09BC"]) expect(text).not.toContain(secret);
  });

  it("keeps edits from a project the person has left, without its name", () => {
    const [row] = build({ edits: [edit(MAYA.id, "format_edit", 0, "left")] }).edits;
    expect(row).toMatchObject({ project: "A project you're no longer in", file: null, charactersChanged: 0 });
  });

  it("doesn't call an unknown size zero", () => {
    expect(build({ edits: [edit(MAYA.id, "before_tracking", 0)] }).edits[0].charactersChanged).toBeNull();
  });

  it("works for a brand new account", () => {
    const data = build({});
    expect(data.projects).toEqual([]);
    expect(data.googleDrive).toEqual({ connected: false, connectedAt: null });
  });
});
