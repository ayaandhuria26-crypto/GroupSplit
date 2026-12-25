import { daysUntil, dueCountdown } from "@/frontend/shared/dueCountdown";
import type { FactTask, ProjectFacts } from "@/middle/helpChat/facts";
import { rootOf, wordsIn } from "@/middle/helpChat/find";
import { schoolDay } from "@/middle/projects/schoolDay";

// Answers about the project that is open. They are made from what is on its board at
// that moment, so there is nothing in them that isn't there too.

export const PROJECT_QUESTIONS = {
  "my-tasks": "What do I have to do next?",
  "due-dates": "What’s due soon?",
  progress: "How far are we?",
  "who-does": "Who’s doing what?",
  "my-percent": "How much did I do?",
} as const;

export type ProjectQuestion = keyof typeof PROJECT_QUESTIONS;
export type ProjectAnswer = { text: string; tasks: FactTask[]; page: "tasks" | "report" };

const SOON_DAYS = 7;
// Words of a question that say nothing about which task or person is meant.
const FILLER = new Set(
  "who whose whos the does doing has have had did will task part working work making make for our and what which with that this anybody anyone somebody someone responsible take finish his her their about when due date deadline project"
    .split(" ")
    .map(rootOf),
);

export function isAboutProject(id: string): id is ProjectQuestion {
  return id in PROJECT_QUESTIONS;
}

export function answerFromProject(
  id: ProjectQuestion,
  facts: ProjectFacts,
  question: string,
  today: string = schoolDay(new Date()),
): ProjectAnswer {
  const { tasks, dueDate, isTurnedIn } = facts;
  const open = tasks.filter(({ status }) => status !== "done").sort(byDueDate);
  const board = (text: string, list: FactTask[] = []): ProjectAnswer => ({ text, tasks: list, page: "tasks" });

  if (id === "my-percent") {
    return { text: "That’s in your report, with the reasons for every percent.", tasks: [], page: "report" };
  }
  if (tasks.length === 0 && !isTurnedIn) return board("There are no tasks on the board yet. Add the first one.");
  // "Is Leo done?" and "What is left for Leo?" are about Leo too.
  const isAboutPerson = id !== "due-dates" && bestFits(facts.members, (name) => name, question).length > 0;
  if (id === "who-does" || isAboutPerson) return whoDoes(facts, open, question);
  if (isTurnedIn) return board("Nothing is left to do. This project is turned in.");

  if (id === "due-dates") {
    const [named] = bestFits(open, ({ title }) => title, question);
    if (named) {
      const when = named.dueDate ? dueCountdown(named.dueDate, today).text : "No due date yet";
      return board(`${when}:`, [named]);
    }
    const soon = open.filter((task) => task.dueDate && daysUntil(task.dueDate, today) <= SOON_DAYS);
    const project = dueDate
      ? `The project is ${dueCountdown(dueDate, today).text.toLowerCase()}.`
      : "The project has no due date yet.";
    return board(`${project} ${soon.length > 0 ? "These tasks come first:" : "No open task is due in the next 7 days."}`, soon);
  }

  if (id === "progress") {
    if (open.length === 0) return board(`All ${tasks.length} tasks are done.`);
    return board(`${tasks.length - open.length} of ${tasks.length} tasks are done. Still open:`, open);
  }

  const mine = open.filter(({ isMine }) => isMine);
  const free = open.filter(({ owner }) => owner === null);
  const toAgree = tasks.filter(({ needsMyOk }) => needsMyOk).length;
  const ok = toAgree > 0 ? ` ${count(toAgree)} ${toAgree === 1 ? "needs" : "need"} your OK.` : "";
  if (mine.length > 0) return board(`You have ${count(mine.length)} left.${ok}`, mine);
  if (free.length > 0) return board(`You have no open tasks.${ok} Nobody has these yet, so you could take one:`, free);
  return board(`You have no open tasks.${ok}`);
}

// "Who's doing the poster?" and "What is Leo doing?"
function whoDoes({ members, tasks }: ProjectFacts, open: FactTask[], question: string): ProjectAnswer {
  const answer = (text: string, list: FactTask[]): ProjectAnswer => ({ text, tasks: list, page: "tasks" });
  const people = bestFits(members, (name) => name, question);
  const named = bestFits(tasks, ({ title }) => title, question);

  // "Who will do the poster?" is about the poster, also if somebody is called Will.
  const isAboutTask = named.length > 0 && (people.length === 0 || /\bwho/i.test(question));
  if (!isAboutTask && people.length > 0) {
    const theirs = (list: FactTask[]) => list.filter(({ owner }) => owner !== null && people.includes(owner));
    // Two people can have the same first name.
    const who = people.length === 1 ? people[0].split(" ")[0] : people.join(" and ");
    const has = people.length === 1 ? "has" : "have";
    const left = theirs(open);
    if (left.length > 0) return answer(`${who} ${has} ${count(left.length)} left:`, left);
    const done = theirs(tasks);
    return done.length > 0 ? answer(`${who} finished ${count(done.length)}:`, done) : answer(`${who} ${has} no task yet.`, []);
  }

  if (!isAboutTask) {
    const lost = keyWordsIn(question).length > 0 ? "I can’t find that on your board. " : "";
    return answer(lost + (open.length > 0 ? "This is still open:" : "All tasks are done."), open);
  }
  if (named.length > 1) return answer("These fit:", named);
  const [task] = named;
  const who = task.isMine ? "You" : task.owner?.split(" ")[0];
  if (!who) return answer(task.status === "done" ? "That one is done." : "Nobody has that one yet.", named);
  return answer(`${who} ${task.status === "done" ? "finished it." : `${task.isMine ? "have" : "has"} that one.`}`, named);
}

const keyWordsIn = (question: string) => wordsIn(question).map(rootOf).filter((word) => word.length > 2 && !FILLER.has(word));

// The ones that share the most words with the question. More than one when they fit equally well.
function bestFits<T>(list: T[], textOf: (one: T) => string, question: string): T[] {
  const asked = new Set(keyWordsIn(question));
  const shared = (one: T) => wordsIn(textOf(one)).filter((word) => asked.has(rootOf(word))).length;
  const most = Math.max(1, ...list.map(shared));
  return list.filter((one) => shared(one) === most);
}

const count = (tasks: number) => (tasks === 1 ? "1 task" : `${tasks} tasks`);

// Tasks without a due date come last.
const byDueDate = (a: FactTask, b: FactTask) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");
