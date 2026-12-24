import { beforeEach, describe, expect, it, vi } from "vitest";
import * as store from "@/backend/experiment/store";
import { loadReportRows } from "@/backend/report/rows";
import { member, rows, task } from "@/middle/report/testData";
import { ExperimentError } from "./access";
import { changeProject, experimentStatus, exportProject, makeProject, type NewScriptedProject } from "./projects";

vi.mock("@/backend/experiment/store");
vi.mock("@/backend/report/rows");

const A = "a@test.example";
const B = "b@test.example";
const C = "c@test.example";
const ACCOUNTS = [A, B, C];

const PROJECT = "5e8b1c1e-3f1d-4d4f-9a53-0f3a1f0b9c11";
const TASK = "7c3f0a52-0b6e-4a57-8f5e-1f2d3c4b5a69";

function person(email: string, driveConnected = true): store.TestPerson {
  return { id: `id of ${email}`, email, driveConnected };
}

function project(changes: Partial<NewScriptedProject> = {}): NewScriptedProject {
  return {
    id: PROJECT,
    name: "A fair group",
    due: "2027-01-15",
    members: [A, B, C],
    tasks: [{ id: TASK, title: "Write", owner: B, size: "Complex", due: "2027-01-13" }],
    doc: { id: "doc", title: "Bees" },
    ...changes,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(store.findPeople).mockResolvedValue([person(C, false), person(B, false), person(A)]);
  vi.mocked(store.listMemberEmails).mockResolvedValue([]);
});

describe("experimentStatus", () => {
  it("says for every account what is still missing, in the order of the settings", async () => {
    vi.mocked(store.findPeople).mockResolvedValue([person(B, false), person(A)]);
    const { accounts } = await experimentStatus(ACCOUNTS);
    expect(accounts).toEqual([
      { email: A, signedIn: true, driveConnected: true },
      { email: B, signedIn: true, driveConnected: false },
      { email: C, signedIn: false, driveConnected: false },
    ]);
  });
});

describe("makeProject", () => {
  it("makes the project with the members in the order A, B, C", async () => {
    expect(await makeProject(ACCOUNTS, project())).toEqual({ made: true });
    expect(store.writeProject).toHaveBeenCalledExactlyOnceWith({
      id: PROJECT,
      name: "A fair group",
      dueDate: "2027-01-15",
      memberIds: [`id of ${A}`, `id of ${B}`, `id of ${C}`],
      tasks: [{ id: TASK, title: "Write", size: "L", ownerId: `id of ${B}`, dueDate: "2027-01-13" }],
      doc: { id: "doc", title: "Bees" },
    });
  });

  it("does nothing the second time", async () => {
    vi.mocked(store.listMemberEmails).mockResolvedValue([A, B, C]);
    vi.mocked(store.isComplete).mockResolvedValue(true);
    expect(await makeProject(ACCOUNTS, project())).toEqual({ made: false });
    expect(store.removeUnfinished).not.toHaveBeenCalled();
    expect(store.writeProject).not.toHaveBeenCalled();
  });

  // The site can crash before the members are there, and also after that but before the Doc is linked.
  it.each([[[]], [[A, B, C]]])("starts again after a crash that left the members %j", async (members) => {
    vi.mocked(store.listMemberEmails).mockResolvedValue(members);
    vi.mocked(store.isComplete).mockResolvedValue(false);
    expect(await makeProject(ACCOUNTS, project())).toEqual({ made: true });
    expect(store.removeUnfinished).toHaveBeenCalledExactlyOnceWith(PROJECT, `id of ${A}`);
    expect(vi.mocked(store.removeUnfinished).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(store.writeProject).mock.invocationCallOrder[0],
    );
  });

  it("never touches a project that somebody else is in", async () => {
    vi.mocked(store.listMemberEmails).mockResolvedValue([A, B, "real.student@school.test"]);
    await expect(makeProject(ACCOUNTS, project())).rejects.toThrow("belongs to other people");
    expect(store.removeUnfinished).not.toHaveBeenCalled();
  });

  it.each<[string, Partial<NewScriptedProject>, string]>([
    ["too few members", { members: [A, B] }, "at least 3 members"],
    ["somebody who isn't a test account", { members: [A, B, "real.student@school.test"] }, "isn't one of the test accounts"],
    ["a task of somebody outside the group", { tasks: [{ ...project().tasks[0], owner: "d@test.example" }] }, "isn't in the group"],
    ["an id that can't exist", { id: "1" }, "Something is missing"],
    ["a task id that can't exist", { tasks: [{ ...project().tasks[0], id: "T1" }] }, "Something is missing"],
    ["a date that doesn't exist", { due: "2027-02-30" }, "Something is missing"],
    ["a task date that doesn't exist", { tasks: [{ ...project().tasks[0], due: "tomorrow" }] }, "Something is missing"],
    ["no Doc", { doc: { id: "", title: "Bees" } }, "Something is missing"],
  ])("refuses %s", async (_, changes, sentence) => {
    const making = makeProject(ACCOUNTS, project(changes));
    await expect(making).rejects.toThrow(ExperimentError);
    await expect(making).rejects.toThrow(sentence);
    expect(store.writeProject).not.toHaveBeenCalled();
  });

  it("needs everybody to have signed in, and A to have connected Drive", async () => {
    vi.mocked(store.findPeople).mockResolvedValue([person(A), person(B)]);
    await expect(makeProject(ACCOUNTS, project())).rejects.toThrow(`${C} hasn't signed in`);
    vi.mocked(store.findPeople).mockResolvedValue([person(A, false), person(B), person(C)]);
    await expect(makeProject(ACCOUNTS, project())).rejects.toThrow(`${A} hasn't connected Google Drive`);
    expect(store.writeProject).not.toHaveBeenCalled();
  });
});

// An outsider, and somebody who was only invited and has no account.
const NOT_ONLY_TEST_ACCOUNTS = [[], [A, B, "real.student@school.test"], [A, B, null]];

describe("changeProject", () => {
  const changes = { due: "2027-01-16", tasks: [{ id: TASK, due: "2027-01-14", done: true }] };

  it("moves the dates and ticks off tasks", async () => {
    vi.mocked(store.listMemberEmails).mockResolvedValue([A, "B@Test.Example", C]);
    expect(await changeProject(ACCOUNTS, PROJECT, changes)).toEqual({ changed: true });
    expect(store.updateProject).toHaveBeenCalledExactlyOnceWith(PROJECT, "2027-01-16", [
      { id: TASK, dueDate: "2027-01-14", done: true },
    ]);
  });

  it.each(NOT_ONLY_TEST_ACCOUNTS.map((members) => [members]))("finds nothing when the members are %j", async (members) => {
    vi.mocked(store.listMemberEmails).mockResolvedValue(members);
    expect(await changeProject(ACCOUNTS, PROJECT, changes)).toBeNull();
    expect(store.updateProject).not.toHaveBeenCalled();
  });

  it("refuses dates and ids that can't exist", async () => {
    vi.mocked(store.listMemberEmails).mockResolvedValue([A, B, C]);
    expect(await changeProject(ACCOUNTS, "1", changes)).toBeNull();
    await expect(changeProject(ACCOUNTS, PROJECT, { ...changes, due: "2027-13-01" })).rejects.toThrow("due date");
    await expect(
      changeProject(ACCOUNTS, PROJECT, { ...changes, tasks: [{ ...changes.tasks[0], due: "" }] }),
    ).rejects.toThrow("due date");
    await expect(
      changeProject(ACCOUNTS, PROJECT, { ...changes, tasks: [{ ...changes.tasks[0], id: "T1" }] }),
    ).rejects.toThrow("id that can't exist");
    expect(store.updateProject).not.toHaveBeenCalled();
  });
});

describe("exportProject", () => {
  it("gives the record that the scoring takes", async () => {
    vi.mocked(store.listMemberEmails).mockResolvedValue([A, B, C]);
    vi.mocked(loadReportRows).mockResolvedValue(
      rows({ members: [member("a"), member("b")], tasks: [task("b", { size: "L" })] }),
    );
    const answer = await exportProject(ACCOUNTS, PROJECT);
    expect(loadReportRows).toHaveBeenCalledExactlyOnceWith(PROJECT);
    expect(answer?.project.members).toEqual(["a", "b"]);
    expect(answer?.project.tasks).toMatchObject([{ owner: "b", complexity: "Complex" }]);
  });

  it.each(NOT_ONLY_TEST_ACCOUNTS.map((members) => [members]))("reads nothing when the members are %j", async (members) => {
    vi.mocked(store.listMemberEmails).mockResolvedValue(members);
    expect(await exportProject(ACCOUNTS, PROJECT)).toBeNull();
    expect(loadReportRows).not.toHaveBeenCalled();
  });
});
