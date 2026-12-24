import type { OpenCheck } from "@/backend/submission/store";
import type { JoinedMember, Task } from "@/backend/tasks/queries";
import type { GroupAnswer } from "@/middle/report/input/confirmations";
import { listOf } from "@/middle/tasks/names";
import { quoted } from "@/middle/tasks/results";

// What a group should have finished before it turns its project in. An open item
// doesn't stop anyone, because a real deadline doesn't wait. It is written into
// the report instead, and the teacher reads it there.

type State = {
  // What to press to do something about it. Null when there is nothing to do.
  todo: string | null;
  text: string;
} & (
  | { isDone: true }
  // This goes into the frozen report. It has no names in it, because those have
  // to disappear when someone deletes their account.
  | { isDone: false; forTeacher: string }
);

export type ChecklistItem = State & {
  key: "tasks" | "files" | "report";
  title: string;
  // The place where the group can do something about it.
  href: string;
};

export type ChecklistInput = {
  projectId: string;
  // Named the way the reader knows them: "you", "Leo".
  members: readonly JoinedMember[];
  tasks: readonly Pick<Task, "title" | "status" | "ownerId">[];
  files: readonly { title: string; tracking: "works" | "waiting" | "interrupted" }[];
  answers: readonly Pick<GroupAnswer, "userId" | "confirmed" | "commented">[];
  // "none" while there is nothing to go on yet, "unknown" when the report
  // couldn't be worked out.
  numbers: "there" | "none" | "unknown";
};

export function checklist(input: ChecklistInput): ChecklistItem[] {
  const page = `/projects/${input.projectId}`;
  return [
    { key: "tasks", title: "Every task is done or someone has it", href: `${page}/tasks`, ...taskState(input) },
    { key: "files", title: "Your files are linked and tracked", href: `${page}/files`, ...fileState(input) },
    { key: "report", title: "Everyone looked at the report", href: `${page}/report`, ...answerState(input) },
  ];
}

export function openChecks(items: readonly ChecklistItem[]): OpenCheck[] {
  return items.flatMap((item) => (item.isDone ? [] : [{ key: item.key, text: item.forTeacher }]));
}

function taskState({ tasks, members }: ChecklistInput): State {
  const unfinished = tasks.filter((task) => task.status !== "done");
  const nobodyHas = unfinished.filter((task) => !members.some(({ userId }) => userId === task.ownerId));

  if (nobodyHas.length > 0) {
    const [isnt, wasnt, it] = nobodyHas.length === 1 ? ["isn’t", "wasn’t", "it"] : ["aren’t", "weren’t", "them"];
    return {
      isDone: false,
      todo: "Open the tasks",
      text: `${titles(nobodyHas)} ${isnt} done, and nobody has ${it}.`,
      forTeacher: `${nobodyHas.length} of ${counted(tasks, "task")} ${wasnt} done, and nobody had ${it}.`,
    };
  }
  if (unfinished.length > 0) {
    const [isnt, theyre, it] = unfinished.length === 1 ? ["isn’t", "it’s", "it"] : ["aren’t", "they’re", "them"];
    return {
      isDone: true,
      todo: "Open the tasks",
      text: `${titles(unfinished)} ${isnt} marked as done. If ${theyre} finished, mark ${it} before you turn in, because nobody can afterwards.`,
    };
  }
  return ready(tasks.length === 0 ? "This project has no tasks." : `${all(tasks, "task")} done.`);
}

function fileState({ files }: ChecklistInput): State {
  if (files.length === 0) {
    return {
      isDone: false,
      todo: "Link a file",
      text: "No file is linked, so the report can’t say who wrote what.",
      forTeacher: "No file was linked, so the report can’t say who wrote what.",
    };
  }

  const interrupted = files.filter((file) => file.tracking === "interrupted");
  if (interrupted.length > 0) {
    const isOne = interrupted.length === 1;
    return {
      isDone: false,
      todo: "Open the files",
      text: isOne
        ? `${titles(interrupted)} isn’t tracked right now, so its newest words and its PDF would be missing.`
        : `${titles(interrupted)} aren’t tracked right now, so their newest words and their PDFs would be missing.`,
      forTeacher: isOne
        ? `${titles(interrupted)} wasn’t tracked at the end, so its newest words may be missing.`
        : `${titles(interrupted)} weren’t tracked at the end, so their newest words may be missing.`,
    };
  }

  const waiting = files.filter((file) => file.tracking === "waiting");
  if (waiting.length > 0) {
    const isOne = waiting.length === 1;
    return {
      isDone: false,
      todo: "Open the files",
      text: `${titles(waiting)} ${isOne ? "hasn’t been checked since it was" : "haven’t been checked since they were"} linked.`,
      forTeacher: `${titles(waiting)} ${isOne ? "wasn’t checked after it was" : "weren’t checked after they were"} linked.`,
    };
  }
  return ready(`${all(files, "file")} tracked.`);
}

function answerState({ members, answers, numbers }: ChecklistInput): State {
  const open = { isDone: false, todo: "Open the report" } as const;
  if (numbers === "unknown") {
    return {
      ...open,
      text: "The report can’t be worked out right now, so we can’t tell who said that it looks right.",
      forTeacher: "Nobody could look at the report.",
    };
  }

  const without = answers.filter((answer) => answer.confirmed !== "yes" && !answer.commented);
  if (without.length === 0) return ready(everyoneAnswered(answers));
  if (numbers === "none") {
    return {
      ...open,
      text: "There are no numbers in the report yet, so nobody can say if they look right.",
      forTeacher: "There were no numbers in the report, so nobody could say if they look right.",
    };
  }

  const silent = without.filter((answer) => answer.confirmed === "no");
  const outdated = without.filter((answer) => answer.confirmed === "changed");
  const people = counted(answers, "person");
  const names = (group: typeof without) =>
    members.filter(({ userId }) => group.some((answer) => answer.userId === userId)).map(({ name }) => name);

  if (silent.length === 0) {
    return {
      ...open,
      text: `The numbers changed after ${listOf(names(outdated))} said yes, so that doesn’t count anymore.`,
      forTeacher: `${outdated.length} of ${people} said that the report looks right, but the numbers changed after that.`,
    };
  }
  const start = `${havent(names(silent))} said if the report looks right`;
  const startForTeacher = `${silent.length} of ${people} didn’t say if the report looks right`;
  if (outdated.length === 0) return { ...open, text: `${start}.`, forTeacher: `${startForTeacher}.` };
  return {
    ...open,
    text: `${start}, and the numbers changed after ${listOf(names(outdated))} said yes.`,
    forTeacher: `${startForTeacher}, and ${outdated.length} said yes before the numbers changed.`,
  };
}

function ready(text: string): State {
  return { isDone: true, todo: null, text };
}

function everyoneAnswered(answers: ChecklistInput["answers"]): string {
  const yes = answers.filter((answer) => answer.confirmed === "yes").length;
  if (yes === answers.length) return "Everyone said that it looks right.";
  if (yes === 0) return "Everyone wrote a comment instead of saying yes.";
  return `${yes} said that it looks right, and ${answers.length - yes} wrote a comment instead.`;
}

// "You haven’t", "Leo hasn’t", "You and Leo haven’t"
function havent(names: string[]): string {
  const list = listOf(names);
  const isOneTeammate = names.length === 1 && names[0] !== "you";
  return `${list.charAt(0).toUpperCase()}${list.slice(1)} ${isOneTeammate ? "hasn’t" : "haven’t"}`;
}

function titles(items: readonly { title: string }[]): string {
  return listOf(items.map(({ title }) => quoted(title)));
}

// "The only task is", "Both tasks are", "All 3 tasks are"
function all(items: readonly unknown[], noun: string): string {
  if (items.length === 1) return `The only ${noun} is`;
  return items.length === 2 ? `Both ${noun}s are` : `All ${items.length} ${noun}s are`;
}

// "1 task", "6 tasks", "4 people"
function counted(items: readonly unknown[], noun: "task" | "person"): string {
  if (items.length === 1) return `1 ${noun}`;
  return `${items.length} ${noun === "person" ? "people" : `${noun}s`}`;
}
