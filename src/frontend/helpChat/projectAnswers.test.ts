import { describe, expect, it } from "vitest";
import type { FactTask, ProjectFacts } from "@/middle/helpChat/facts";
import { answerFromProject } from "./projectAnswers";

const today = "2027-01-11";
const task = (title: string, owner: string | null, more: Partial<FactTask> = {}): FactTask => ({
  title,
  owner,
  isMine: owner === "Maya Torres",
  dueDate: null,
  status: "todo",
  needsMyOk: false,
  ...more,
});
const facts: ProjectFacts = {
  isTurnedIn: false,
  dueDate: "2027-01-14",
  members: ["Maya Torres", "Leo Kim", "Sam Okafor"],
  tasks: [
    task("Write the introduction", "Maya Torres", { status: "done" }),
    task("Draw the poster", "Maya Torres", { dueDate: "2027-01-13" }),
    task("Find three sources", "Leo Kim", { dueDate: "2027-01-12", needsMyOk: true }),
    task("Print the handout", null),
    task("Practice the talk", "Maya Torres", { dueDate: "2027-01-30" }),
  ],
};
const answer = (id: Parameters<typeof answerFromProject>[0], question = "", change: Partial<ProjectFacts> = {}) => {
  const { text, tasks } = answerFromProject(id, { ...facts, ...change }, question, today);
  return [text, ...tasks.map(({ title }) => title)];
};

describe("answers about the open project", () => {
  it("says what I have to do, the first thing first", () => {
    expect(answer("my-tasks")).toEqual(["You have 2 tasks left. 1 task needs your OK.", "Draw the poster", "Practice the talk"]);
    const withoutMine = facts.tasks.filter(({ isMine }) => !isMine);
    expect(answer("my-tasks", "", { tasks: withoutMine })).toEqual([
      "You have no open tasks. 1 task needs your OK. Nobody has these yet, so you could take one:",
      "Print the handout",
    ]);
    expect(answer("my-tasks", "", { isTurnedIn: true })).toEqual(["Nothing is left to do. This project is turned in."]);
    for (const id of ["my-tasks", "due-dates", "progress", "who-does"] as const) {
      expect(answer(id, "", { tasks: [] })).toEqual(["There are no tasks on the board yet. Add the first one."]);
    }
  });

  it("says what is due, and how far everybody is", () => {
    expect(answer("due-dates")).toEqual([
      "The project is due in 3 days. These tasks come first:",
      "Find three sources",
      "Draw the poster",
    ]);
    expect(answer("due-dates", "", { dueDate: null, tasks: [task("Print the handout", null)] })).toEqual([
      "The project has no due date yet. No open task is due in the next 7 days.",
    ]);
    expect(answer("due-dates", "when is the poster due")).toEqual(["Due in 2 days:", "Draw the poster"]);
    expect(answer("due-dates", "when is the handout due")).toEqual(["No due date yet:", "Print the handout"]);
    expect(answer("progress")[0]).toBe("1 of 5 tasks are done. Still open:");
  });

  it("knows who has a task, and what somebody has", () => {
    expect(answer("who-does", "Who’s doing the poster?")).toEqual(["You have that one.", "Draw the poster"]);
    expect(answer("who-does", "who has the handouts")).toEqual(["Nobody has that one yet.", "Print the handout"]);
    expect(answer("who-does", "did somebody write the introduction")).toEqual(["You finished it.", "Write the introduction"]);
    expect(answer("who-does", "what is leo doing")).toEqual(["Leo has 1 task left:", "Find three sources"]);
    expect(answer("who-does", "what does Sam have to do")).toEqual(["Sam has no task yet."]);
    expect(answer("who-does", "who is doing the video")[0]).toBe("I can’t find that on your board. This is still open:");
    expect(answer("who-does", "Who’s doing what?")[0]).toBe("This is still open:");
  });

  it("doesn't mix up people or tasks", () => {
    const done = { status: "done" } as const;
    const tasks = [
      task("Take photos for the slides", "Will Brown", done),
      task("Make the slides", "Maya Lopez", done),
      task("Draw the poster", "Sam Okafor"),
      task("Film the video", "Maya Lopez"),
      task("Print the map", null, done),
    ];
    const group = { members: ["Maya Torres", "Maya Lopez", "Will Brown", "Sam Okafor"], tasks };
    const ask = (question: string) => answer("who-does", question, group);
    expect(ask("who is doing the slides")).toEqual(["These fit:", "Take photos for the slides", "Make the slides"]);
    expect(ask("what is Maya Lopez doing")).toEqual(["Maya has 1 task left:", "Film the video"]);
    expect(ask("what is maya doing")).toEqual(["Maya Torres and Maya Lopez have 1 task left:", "Film the video"]);
    expect(ask("who will do the poster")).toEqual(["Sam has that one.", "Draw the poster"]);
    expect(ask("what has Brown done")).toEqual(["Will finished 1 task:", "Take photos for the slides"]);
    expect(ask("who did the map")).toEqual(["That one is done.", "Print the map"]);
  });
});
