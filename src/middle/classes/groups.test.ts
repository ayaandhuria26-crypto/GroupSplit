import { describe, expect, it } from "vitest";
import type { ClassProject } from "@/backend/classes/queries";
import { groupRows } from "./groups";
import { PRESETS, presetOf } from "./presets";

const today = "2027-01-20";
const project = (id: string, changes: Partial<ClassProject> = {}): ClassProject => ({
  id,
  name: id,
  dueDate: null,
  status: "active",
  members: [],
  tasks: [],
  daysOffWaiting: 0,
  ...changes,
});

describe("groupRows", () => {
  it("counts the tasks and says when a group turned in", () => {
    const [row] = groupRows(
      [project("rivers", { status: "submitted", tasks: [{ isDone: true }, { isDone: false }] })],
      [{ projectId: "rivers", submittedAt: "2027-01-15T20:00:00Z", flags: 0 }],
      today,
    );
    expect(row).toMatchObject({ done: 1, total: 2, turnedInAt: "2027-01-15T20:00:00Z", notes: [] });
  });

  it("says what is worth a look", () => {
    const rows = groupRows(
      [project("late", { dueDate: "2027-01-19", daysOffWaiting: 2 }), project("done", { dueDate: "2027-01-19" })],
      [{ projectId: "done", submittedAt: "2027-01-19T20:00:00Z", flags: 1 }],
      today,
    );
    expect(rows.map(({ id, notes }) => [id, notes])).toEqual([
      ["done", ["1 thing worth a look"]],
      ["late", ["2 days off to confirm", "Past the due date"]],
    ]);
  });

  it("asks for no more days off once a group turned in", () => {
    const turnedIn = [{ projectId: "done", submittedAt: "2027-01-19T20:00:00Z", flags: 0 }];
    expect(groupRows([project("done", { status: "submitted", daysOffWaiting: 1 })], turnedIn, today)[0].notes).toEqual([]);
  });

  it("puts those first, then the soonest due", () => {
    const rows = groupRows(
      [
        project("no date"),
        project("later", { dueDate: "2027-02-20" }),
        project("sooner", { dueDate: "2027-01-21" }),
        project("waiting", { daysOffWaiting: 1 }),
      ],
      [],
      today,
    );
    expect(rows.map(({ id }) => id)).toEqual(["waiting", "sooner", "later", "no date"]);
  });
});

describe("presets", () => {
  it.each(PRESETS)("$name adds up to 100", ({ weights }) => {
    expect(Object.values(weights).reduce((sum, weight) => sum + weight, 0)).toBe(100);
  });

  it("finds the one a class uses, in whatever order the database gives it", () => {
    expect(presetOf({ communication: 5, activity: 5, peer: 15, tasks: 25, content: 50 }).id).toBe("final");
    expect(presetOf(null).id).toBe("balanced");
  });
});
