import { describe, expect, it } from "vitest";
import { checklist, openChecks, type ChecklistInput } from "./checklist";

const members = [
  { userId: "maya", name: "you" },
  { userId: "leo", name: "Leo" },
  { userId: "sam", name: "Sam" },
];

type Answer = ChecklistInput["answers"][number];
const yes = (userId: string): Answer => ({ userId, confirmed: "yes", commented: false });
const comment = (userId: string): Answer => ({ userId, confirmed: "no", commented: true });
const nothing = (userId: string): Answer => ({ userId, confirmed: "no", commented: false });
const outdated = (userId: string): Answer => ({ userId, confirmed: "changed", commented: false });

type Task = ChecklistInput["tasks"][number];
const done = (title: string): Task => ({ title, status: "done", ownerId: "maya" });
const open = (title: string, ownerId: string | null): Task => ({ title, status: "doing", ownerId });

function check(key: string, overrides: Partial<ChecklistInput>) {
  const items = checklist({
    projectId: "rivers",
    members,
    tasks: [done("Outline")],
    files: [{ title: "Essay", tracking: "works" }],
    answers: [yes("maya"), yes("leo"), yes("sam")],
    numbers: "there",
    ...overrides,
  });
  const item = items.find((one) => one.key === key)!;
  return { ...item, forTeacher: openChecks(items).find((one) => one.key === key)?.text ?? null };
}

describe("checklist", () => {
  it("has nothing for the teacher when everything is ready", () => {
    const items = checklist({
      projectId: "rivers",
      members,
      tasks: [done("Outline"), done("Draw the map")],
      files: [{ title: "Essay", tracking: "works" }],
      answers: [yes("maya"), yes("leo"), yes("sam")],
      numbers: "there",
    });
    expect(items.map(({ key, isDone, text }) => [key, isDone, text])).toEqual([
      ["tasks", true, "Both tasks are done."],
      ["files", true, "The only file is tracked."],
      ["report", true, "Everyone said that it looks right."],
    ]);
    expect(openChecks(items)).toEqual([]);
  });

  it("links every item to the place where the group can do something about it", () => {
    const items = checklist({ projectId: "rivers", members, tasks: [open("Intro", "leo")], files: [], answers: [nothing("leo")], numbers: "there" });
    expect(items.map(({ href, todo }) => [href, todo])).toEqual([
      ["/projects/rivers/tasks", "Open the tasks"],
      ["/projects/rivers/files", "Link a file"],
      ["/projects/rivers/report", "Open the report"],
    ]);
    for (const key of ["tasks", "files", "report"]) expect(check(key, {}).todo).toBeNull();
  });

  it("puts what is open into the frozen report without anybody’s name", () => {
    const items = checklist({
      projectId: "rivers",
      members,
      tasks: [open("Draw the map", null)],
      files: [],
      answers: [nothing("maya"), outdated("leo"), yes("sam")],
      numbers: "there",
    });
    expect(openChecks(items)).toEqual([
      { key: "tasks", text: "1 of 1 task wasn’t done, and nobody had it." },
      { key: "files", text: "No file was linked, so the report can’t say who wrote what." },
      {
        key: "report",
        text: "1 of 3 people didn’t say if the report looks right, and 1 said yes before the numbers changed.",
      },
    ]);
  });
});

describe("the tasks", () => {
  it("are fine when the project has none", () => {
    expect(check("tasks", { tasks: [] })).toMatchObject({ isDone: true, text: "This project has no tasks." });
  });

  it("are open while nobody has one of them", () => {
    expect(check("tasks", { tasks: [done("Outline"), open("Draw the map", null), open("Intro", "leo")] })).toMatchObject({
      isDone: false,
      text: "“Draw the map” isn’t done, and nobody has it.",
      forTeacher: "1 of 3 tasks wasn’t done, and nobody had it.",
    });
    expect(check("tasks", { tasks: [open("Draw the map", null), open("Intro", null)] })).toMatchObject({
      text: "“Draw the map” and “Intro” aren’t done, and nobody has them.",
      forTeacher: "2 of 2 tasks weren’t done, and nobody had them.",
    });
  });

  it("count as nobody’s when their owner left the group", () => {
    expect(check("tasks", { tasks: [open("Draw the map", "alex")] }).isDone).toBe(false);
  });

  it("are fine when a member has every open one, but the list still names them", () => {
    expect(check("tasks", { tasks: [done("Outline"), open("Draw the map", "leo")] })).toMatchObject({
      isDone: true,
      text: "“Draw the map” isn’t marked as done. If it’s finished, mark it before you turn in, because nobody can afterwards.",
      forTeacher: null,
    });
  });
});

describe("the files", () => {
  it("are open when one can’t be read any more", () => {
    const files: ChecklistInput["files"] = [
      { title: "Essay", tracking: "works" },
      { title: "Slides", tracking: "interrupted" },
      { title: "Notes", tracking: "waiting" },
    ];
    expect(check("files", { files })).toMatchObject({
      isDone: false,
      text: "“Slides” isn’t tracked right now, so its newest words and its PDF would be missing.",
      forTeacher: "“Slides” wasn’t tracked at the end, so its newest words may be missing.",
    });
  });

  it("are open until the first check", () => {
    expect(check("files", { files: [{ title: "Essay", tracking: "waiting" }] })).toMatchObject({
      isDone: false,
      text: "“Essay” hasn’t been checked since it was linked.",
    });
  });
});

describe("the answers to the report", () => {
  it("say who is missing, the reader first", () => {
    const text = (...answers: Answer[]) => check("report", { answers }).text;
    expect(text(nothing("maya"), yes("leo"), yes("sam"))).toBe("You haven’t said if the report looks right.");
    expect(text(yes("maya"), nothing("leo"), yes("sam"))).toBe("Leo hasn’t said if the report looks right.");
    expect(text(nothing("maya"), nothing("leo"), nothing("sam"))).toBe("You, Leo and Sam haven’t said if the report looks right.");
  });

  it("take a comment as an answer too", () => {
    const text = (...answers: Answer[]) => check("report", { answers });
    expect(text(yes("maya"), comment("leo"), yes("sam"))).toMatchObject({
      isDone: true,
      text: "2 said that it looks right, and 1 wrote a comment instead.",
    });
    expect(text(comment("maya"), comment("leo"))).toMatchObject({
      isDone: true,
      text: "Everyone wrote a comment instead of saying yes.",
    });
    expect(text(yes("maya"), { ...outdated("leo"), commented: true }).isDone).toBe(true);
  });

  it("don’t count a yes from before the numbers changed", () => {
    expect(check("report", { answers: [outdated("maya"), outdated("leo"), yes("sam")] })).toMatchObject({
      isDone: false,
      text: "The numbers changed after you and Leo said yes, so that doesn’t count anymore.",
      forTeacher: "2 of 3 people said that the report looks right, but the numbers changed after that.",
    });
    expect(check("report", { answers: [outdated("maya"), nothing("leo"), yes("sam")] }).text).toBe(
      "Leo hasn’t said if the report looks right, and the numbers changed after you said yes.",
    );
  });

  it("can’t be given while the report has no numbers", () => {
    const answers = [nothing("maya"), nothing("leo")];
    expect(check("report", { answers, numbers: "none" })).toMatchObject({
      isDone: false,
      text: "There are no numbers in the report yet, so nobody can say if they look right.",
    });
    expect(check("report", { answers: [outdated("maya")], numbers: "unknown" }).text).toBe(
      "The report can’t be worked out right now, so we can’t tell who said that it looks right.",
    );
  });
});
