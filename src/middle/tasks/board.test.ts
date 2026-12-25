import { describe, expect, it } from "vitest";
import { boardColumns, boardHref, filterTasks, parseFilter, toBoardTasks, type BoardTask } from "./board";
import { boardViewer } from "./permissions";

function task(id: string, changes: Partial<BoardTask> = {}): BoardTask {
  return {
    id,
    title: id,
    description: null,
    size: "M",
    sizeSource: "group_agreed",
    ownerId: null,
    ownerName: null,
    dueDate: null,
    status: "todo",
    agreedBy: [],
    agreementVersion: 1,
    completedAt: null,
    createdAt: "2027-01-01T12:00:00Z",
    agreement: { agreedCount: 1, total: 1, everyone: true, missing: [], viewerAgreed: true },
    needsMyOk: false,
    canChange: true,
    canPing: false,
    ...changes,
  };
}

const ids = (tasks: BoardTask[]) => tasks.map((entry) => entry.id);
const columnOf = (tasks: BoardTask[], status: BoardTask["status"]) =>
  boardColumns(tasks).find((column) => column.status === status)!;

function finished(day: number, changes: Partial<BoardTask> = {}): BoardTask {
  const completedAt = `2027-01-${String(day).padStart(2, "0")}T12:00:00Z`;
  return task(`day${day}`, { status: "done", completedAt, ...changes });
}

describe("parseFilter", () => {
  it("knows the two filters and shows everyone for anything else", () => {
    expect(parseFilter("mine")).toBe("mine");
    expect(parseFilter("agree")).toBe("agree");
    for (const value of [undefined, "", "MINE", "nonsense", ["mine", "agree"]]) expect(parseFilter(value)).toBe("everyone");
  });
});

describe("boardHref", () => {
  it("keeps the filter and points at a card", () => {
    expect(boardHref("p1")).toBe("/projects/p1/tasks");
    expect(boardHref("p1", "everyone", "t1")).toBe("/projects/p1/tasks#task-t1");
    expect(boardHref("p1", "agree", "t1")).toBe("/projects/p1/tasks?show=agree#task-t1");
  });
});

describe("filterTasks", () => {
  const tasks = [
    task("mine", { ownerId: "me" }),
    task("mine, needs ok", { ownerId: "me", needsMyOk: true }),
    task("theirs, needs ok", { ownerId: "leo", needsMyOk: true }),
    task("nobody"),
  ];

  it("shows everything, only mine, or only what waits for my OK", () => {
    expect(filterTasks(tasks, "everyone", "me")).toHaveLength(4);
    expect(ids(filterTasks(tasks, "mine", "me"))).toEqual(["mine", "mine, needs ok"]);
    expect(ids(filterTasks(tasks, "agree", "me"))).toEqual(["mine, needs ok", "theirs, needs ok"]);
  });

  it("never counts a task nobody has as mine", () => {
    expect(filterTasks([task("nobody")], "mine", "me")).toEqual([]);
  });
});

describe("toBoardTasks", () => {
  const members = [
    { userId: "leo", name: "Leo Park" },
    { userId: "me", name: "Maya Chen" },
  ];
  const project = { status: "active" as const, creatorId: "leo", members };

  it("names the viewer first in who still has to agree", () => {
    const [entry] = toBoardTasks([task("intro")], members, boardViewer(project, "me"));
    expect(entry.agreement.missing).toEqual(["you", "Leo"]);
    expect(entry.needsMyOk).toBe(true);
  });

  it("asks for an OK on finished tasks too, but doesn't offer to change someone else's", () => {
    const [entry] = toBoardTasks([finished(3, { ownerId: "leo" })], members, boardViewer(project, "me"));
    expect(entry).toMatchObject({ needsMyOk: true, canChange: false });
  });

  it("asks for nothing once the project is closed", () => {
    const closed = boardViewer({ ...project, status: "submitted" }, "me");
    expect(toBoardTasks([task("intro")], members, closed)[0]).toMatchObject({ needsMyOk: false, canChange: false });
  });
});

describe("boardColumns", () => {
  it("puts the soonest due first and tasks without a date last", () => {
    const tasks = [
      task("no date"),
      task("february", { dueDate: "2027-02-10" }),
      task("january", { dueDate: "2027-01-05" }),
      task("last year", { dueDate: "2026-12-30" }),
    ];
    expect(ids(columnOf(tasks, "todo").tasks)).toEqual(["last year", "january", "february", "no date"]);
  });

  it("keeps the order tasks were added in when dates are equal or missing", () => {
    const tasks = [task("a"), task("b", { dueDate: "2027-01-05" }), task("c", { dueDate: "2027-01-05" }), task("d")];
    expect(ids(columnOf(tasks, "todo").tasks)).toEqual(["b", "c", "a", "d"]);
  });

  it("puts the newest finished task first, whatever its due date was", () => {
    const tasks = [finished(3, { dueDate: "2027-01-01" }), finished(9), finished(6)];
    expect(ids(columnOf(tasks, "done").tasks)).toEqual(["day9", "day6", "day3"]);
  });

  it("folds nothing away while there are five or fewer finished tasks", () => {
    const { tasks, folded } = columnOf([1, 2, 3, 4, 5].map((day) => finished(day)), "done");
    expect(tasks).toHaveLength(5);
    expect(folded).toEqual([]);
  });

  it("folds the oldest away once there are more than five", () => {
    const { tasks, folded } = columnOf([1, 2, 3, 4, 5, 6, 7].map((day) => finished(day)), "done");
    expect(ids(tasks)).toEqual(["day7", "day6", "day5", "day4", "day3"]);
    expect(ids(folded)).toEqual(["day2", "day1"]);
  });

  it("never folds away a finished task that still needs the viewer's OK", () => {
    const tasks = [1, 2, 3, 4, 5, 6, 7].map((day) => finished(day, { needsMyOk: day === 1 }));
    const column = columnOf(tasks, "done");
    expect(ids(column.tasks)).toEqual(["day7", "day6", "day5", "day4", "day3", "day1"]);
    expect(ids(column.folded)).toEqual(["day2"]);
  });

  it("always has the three columns, in order", () => {
    expect(boardColumns([]).map((column) => column.status)).toEqual(["todo", "doing", "done"]);
  });
});
