import { describe, expect, it } from "vitest";
import type { OwnRows } from "@/backend/account/queries";
import { demoFileId } from "@/middle/demo/fileIds";
import { buildMyData } from "./myData";

const MAYA = { id: "11111111-1111-1111-1111-111111111111", email: "maya@mail.test" };
const LEO = { id: "22222222-2222-2222-2222-222222222222", email: "leo@mail.test", name: "Leo Park" };
const NOW = new Date("2026-12-23T18:00:00Z");

const EMPTY: OwnRows = {
  profile: null,
  memberships: [],
  tasks: [],
  files: [],
  edits: [],
  taskChanges: [],
  ratings: [],
  comments: [],
  confirmations: [],
  messages: [],
  checkIns: [],
  reminders: [],
  uploads: [],
  daysOff: [],
  together: [],
  classes: [],
  statuses: [],
  meetings: [],
  freeHours: [],
  devices: [],
};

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
const rating = (raterId: string, points: number, projectId = "p1") => ({
  rater_id: raterId,
  ratee_id: raterId === LEO.id ? MAYA.id : LEO.id,
  project_id: projectId,
  points,
  created_at: "2026-12-23T10:00:00Z",
});
const comment = (personId: string | null, body: string, projectId = "p1") => ({
  user_id: personId,
  project_id: projectId,
  body,
  created_at: "2026-12-23T11:00:00Z",
});
const confirmation = (personId: string) => ({
  user_id: personId,
  project_id: "p1",
  shares: { [MAYA.id]: 41, [LEO.id]: 59 },
  confirmed_at: "2026-12-23T12:00:00Z",
});

const build = (rows: Partial<OwnRows>) =>
  buildMyData({ user: MAYA, rows: { ...EMPTY, ...rows }, drive: { connected: false }, now: NOW });

describe("buildMyData", () => {
  it("writes someone's data in plain words", () => {
    const data = buildMyData({
      user: MAYA,
      rows: {
        ...EMPTY,
        profile: { name: "Maya Chen", role: "student", created_at: "2026-12-20T14:00:00Z" },
        memberships: [membership(MAYA.id, "p1", "Civil War podcast", MAYA.id)],
        tasks: [task(MAYA.id, "Write the intro")],
        files: [file(MAYA.id, "Script")],
        edits: [edit(MAYA.id, "edit", 120)],
        taskChanges: [taskChange(MAYA.id, "task_reopened", "Write the intro")],
        ratings: [rating(MAYA.id, 40), rating(MAYA.id, 60)],
        comments: [comment(MAYA.id, "I also built the model.")],
        confirmations: [confirmation(MAYA.id)],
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
    expect(data.pointsYouGave).toEqual([{ project: "Civil War podcast", points: [60, 40], at: "2026-12-23T10:00:00Z" }]);
    expect(data.commentsOnReports[0]).toMatchObject({ project: "Civil War podcast", comment: "I also built the model." });
    expect(data.reportsYouConfirmed).toEqual([
      { project: "Civil War podcast", yourPercentThen: 41, at: "2026-12-23T12:00:00Z" },
    ]);
  });

  it("has no link for a file of a demo", () => {
    const demoFile = { ...file(MAYA.id, "Script"), external_id: demoFileId("286fdbec-4f90-4160-97ff-58e13907319c") };
    expect(build({ files: [demoFile] }).linkedFiles[0]).toMatchObject({ title: "Script", link: null });
  });

  it("drops every row that belongs to someone else", () => {
    const data = build({
      memberships: [membership(MAYA.id, "p1", "Podcast", LEO.id), membership(LEO.id, "p2", "Leo's other project", LEO.id)],
      tasks: [task(LEO.id, "Leo's task"), task(null, "Nobody's task"), task(MAYA.id, "Maya's task")],
      files: [file(LEO.id, "Leo's file"), file(null, "A former member's file")],
      edits: [edit(LEO.id, "edit", 999), edit(null, "edit", 888)],
      taskChanges: [taskChange(LEO.id, "task_deleted", "Leo deleted this"), taskChange(null, "task_deleted", "Unknown")],
      ratings: [rating(LEO.id, 5)],
      comments: [comment(LEO.id, "Leo's comment"), comment(null, "A former member's comment")],
      confirmations: [confirmation(LEO.id)],
    });

    expect(data.projects.map((project) => project.name)).toEqual(["Podcast"]);
    expect(data.projects[0].startedByYou).toBe(false);
    expect(data.tasks.map(({ title }) => title)).toEqual(["Maya's task"]);
    expect(data.linkedFiles).toEqual([]);
    expect(data.edits).toEqual([]);
    expect(data.changesToTasks).toEqual([]);
    expect(data.pointsYouGave).toEqual([]);
    expect(data.commentsOnReports).toEqual([]);
    expect(data.reportsYouConfirmed).toEqual([]);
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
        ratings: [rating(MAYA.id, 100)],
        comments: [comment(MAYA.id, "Looks wrong to me")],
        confirmations: [confirmation(MAYA.id)],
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

  it("has what someone wrote and added, and nothing from teammates", () => {
    const at = "2026-12-23T13:00:00Z";
    const own = { user_id: MAYA.id, project_id: "p1" };
    const leos = { user_id: LEO.id, project_id: "p1" };
    const data = build({
      messages: [
        { sender_id: MAYA.id, project_id: "p1", task_id: null, body: "Hi", sent_at: at },
        { sender_id: LEO.id, project_id: "p1", task_id: "t1", body: "Leo's words", sent_at: at },
      ],
      checkIns: [{ ...own, did: "The intro", blockers: null, created_at: at }, { ...leos, did: "Leo's words", blockers: null, created_at: at }],
      reminders: [
        { to_id: MAYA.id, project_id: "p1", type: "urgent", status: "answered", created_at: at },
        { to_id: LEO.id, project_id: "p1", type: "notification", status: "unread", created_at: at },
      ],
      uploads: [{ ...own, title: "Poster", about: "I painted it", created_at: at }, { ...leos, title: "Leo's words", about: "", created_at: at }],
      daysOff: [{ ...own, day: "2026-12-22", reason: "Flu", confirmed_by: "a-teacher" }, { ...leos, day: "2026-12-22", reason: "Leo's words", confirmed_by: null }],
      together: [{ tagged_by: LEO.id, tagged_user_id: MAYA.id, project_id: "p1", section_ref: "2026-12-21", confirmed_at: at }],
    });

    expect(data.messages).toMatchObject([{ where: "Group chat", message: "Hi" }]);
    expect(data.checkIns).toMatchObject([{ whatYouDid: "The intro" }]);
    expect(data.remindersYouGot).toMatchObject([{ from: "A teammate", answered: true }]);
    expect(data.photosAndFilesYouAdded).toMatchObject([{ name: "Poster" }]);
    expect(data.daysOff).toMatchObject([{ reason: "Flu", confirmedByTeacher: true }]);
    expect(data.daysYouWorkedTogether).toMatchObject([{ saidBy: "A teammate", confirmed: true }]);
    expect(JSON.stringify(data)).not.toMatch(/Leo's words|a-teacher|22222222/);
  });

  it("has how it's going, meetings and notifications, and nothing from teammates", () => {
    const at = "2026-12-24T13:00:00Z";
    const meeting = { project_id: "p1", topic: "Practice the talk" };
    const status = { project_id: "p1", kind: "busy", until_day: "2026-12-28", set_at: at } as const;
    const data = build({
      memberships: [membership(MAYA.id, "p1", "Podcast", LEO.id)],
      statuses: [{ ...status, user_id: MAYA.id, note: "Track meet" }, { ...status, user_id: LEO.id, note: "Leo's words" }],
      meetings: [
        { ...meeting, created_by: MAYA.id, created_at: at },
        { ...meeting, topic: "Leo's words", created_by: LEO.id, created_at: at },
      ],
      freeHours: [
        { user_id: MAYA.id, free: ["2026-12-28T16"], created_at: at, meeting },
        { user_id: MAYA.id, free: [], created_at: at, meeting: null },
        { user_id: LEO.id, free: ["2026-12-29T09"], created_at: at, meeting },
      ],
      devices: [{ user_id: MAYA.id, created_at: at }, { user_id: LEO.id, created_at: "2026-12-20T09:00:00Z" }],
    });

    expect(data.howItsGoing).toEqual([
      { project: "Podcast", youSaid: "I'm busy", note: "Track meet", until: "2026-12-28", at },
    ]);
    expect(data.meetingsYouAskedFor).toEqual([{ project: "Podcast", about: "Practice the talk", at }]);
    expect(data.whenYouSaidYouWereFree).toMatchObject([
      { project: "Podcast", meeting: "Practice the talk", hours: ["2026-12-28T16"] },
      { project: "A project you're no longer in", meeting: null, hours: [] },
    ]);
    expect(data.notificationsTurnedOnAt).toEqual([at]);
    expect(JSON.stringify(data)).not.toMatch(/Leo's words|22222222|T09/);
  });
});
