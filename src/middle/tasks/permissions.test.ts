import { describe, expect, it } from "vitest";
import { boardViewer, canChangeSize, canChangeTask, changeProblem } from "./permissions";

const members = [
  { userId: "maya", name: "Maya" },
  { userId: "leo", name: "Leo" },
  { userId: "priya", name: "Priya" },
];
const project = { status: "active" as const, creatorId: "maya", members };

const creator = boardViewer(project, "maya");
const leo = boardViewer(project, "leo");
const priya = boardViewer(project, "priya");

describe("canChangeTask", () => {
  it("lets anyone in the group change an unfinished task", () => {
    for (const status of ["todo", "doing"] as const) {
      expect(canChangeTask({ status, ownerId: "leo" }, priya)).toBe(true);
      expect(canChangeTask({ status, ownerId: null }, priya)).toBe(true);
    }
  });

  it("keeps a finished task for its owner and the project's creator", () => {
    const finished = { status: "done" as const, ownerId: "leo" };
    expect(canChangeTask(finished, leo)).toBe(true);
    expect(canChangeTask(finished, creator)).toBe(true);
    expect(canChangeTask(finished, priya)).toBe(false);
  });

  it("lets anyone fix a finished task that has nobody on it", () => {
    expect(canChangeTask({ status: "done", ownerId: null }, priya)).toBe(true);
  });

  it("changes nothing in a project that is turned in or archived, even for the creator", () => {
    for (const status of ["submitted", "archived"] as const) {
      const viewer = boardViewer({ ...project, status }, "maya");
      expect(canChangeTask({ status: "todo", ownerId: "maya" }, viewer)).toBe(false);
      expect(canChangeTask({ status: "done", ownerId: "maya" }, viewer)).toBe(false);
    }
  });

  it("gives nothing to someone who can see the board but isn't in the group", () => {
    const teacher = boardViewer(project, "teacher");
    expect(teacher.canEdit).toBe(false);
    expect(canChangeTask({ status: "todo", ownerId: null }, teacher)).toBe(false);
  });

  it("takes the creator's powers away once they have left the group", () => {
    const left = boardViewer({ ...project, members: members.slice(1) }, "maya");
    expect(left).toEqual({ id: "maya", canEdit: false, isCreator: false });
  });
});

describe("changeProblem", () => {
  it("is empty when the change is allowed", () => {
    expect(changeProblem(project, null, priya)).toBeNull();
    expect(changeProblem(project, { status: "doing", ownerId: "leo" }, priya)).toBeNull();
  });

  it("explains a finished task and a closed project", () => {
    expect(changeProblem(project, { status: "done", ownerId: "leo" }, priya)).toMatch(/finished/);
    expect(changeProblem({ status: "submitted" }, null, priya)).toMatch(/turned in, so its tasks/);
  });

  it("tells an outsider the same as for a task that doesn't exist", () => {
    expect(changeProblem(project, null, boardViewer(project, "stranger"))).toMatch(/not in this project/);
  });
});

describe("canChangeSize", () => {
  it("only locks sizes that came from the teacher or the rubric", () => {
    expect(canChangeSize({ sizeSource: "teacher" })).toBe(false);
    expect(canChangeSize({ sizeSource: "rubric" })).toBe(false);
    expect(canChangeSize({ sizeSource: "ai" })).toBe(true);
    expect(canChangeSize({ sizeSource: "group_agreed" })).toBe(true);
  });
});
