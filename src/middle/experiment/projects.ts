import "server-only";
import {
  findPeople,
  isComplete,
  listMemberEmails,
  removeUnfinished,
  updateProject,
  writeProject,
  type TaskUpdate,
  type TestPerson,
} from "@/backend/experiment/store";
import { loadReportRows } from "@/backend/report/rows";
import { COMPLEXITY, type Complexity, type ProjectRecord } from "@/backend/scoring/types";
import type { TaskSize } from "@/backend/tasks/queries";
import { schoolDay } from "@/middle/projects/schoolDay";
import { isUuid, isValidIsoDate } from "@/middle/projects/validation";
import { projectRecord } from "@/middle/report/projectRecord";
import { ExperimentError } from "./access";

// What experiment/run.py can ask for. Everything here only works for projects
// whose members are all test accounts, so it can never touch a real group.

export type NewScriptedProject = {
  // The runner chooses the ids, so asking twice doesn't make two projects.
  id: string;
  name: string;
  due: string;
  // Email addresses in the order A, B, C, ...
  members: string[];
  tasks: { id: string; title: string; owner: string; size: Complexity; due: string }[];
  doc: { id: string; title: string };
};

export type ProjectChanges = { due: string; tasks: { id: string; due: string; done: boolean }[] };

export async function experimentStatus(accounts: string[]) {
  const people = await findPeople(accounts);
  return {
    today: schoolDay(new Date()),
    accounts: accounts.map((email) => {
      const person = personWith(email, people);
      return { email, signedIn: person !== undefined, driveConnected: person?.driveConnected ?? false };
    }),
  };
}

export async function makeProject(accounts: string[], project: NewScriptedProject): Promise<object> {
  checkNewProject(accounts, project);

  const existing = await listMemberEmails(project.id);
  if (existing.length > 0) {
    if (!areAllTestAccounts(existing, accounts)) throw new ExperimentError("This project belongs to other people.");
    if (await isComplete(project.id)) return { made: false };
  }

  const people = await findPeople(project.members);
  const idOf = (email: string) => {
    const person = personWith(email, people);
    if (!person) throw new ExperimentError(`${email} hasn't signed in to the site yet.`);
    return person.id;
  };
  const starter = personWith(project.members[0], people);
  if (starter && !starter.driveConnected) {
    throw new ExperimentError(`${starter.email} hasn't connected Google Drive on the site yet.`);
  }

  const memberIds = project.members.map(idOf);
  await removeUnfinished(project.id, memberIds[0]);
  await writeProject({
    id: project.id,
    name: project.name,
    dueDate: project.due,
    memberIds,
    tasks: project.tasks.map((task) => ({
      id: task.id,
      title: task.title,
      size: sizeOf(task.size),
      ownerId: idOf(task.owner),
      dueDate: task.due,
    })),
    doc: project.doc,
  });
  return { made: true };
}

// Null when there is no project of the test accounts with this id.
export async function changeProject(
  accounts: string[],
  projectId: string,
  { due, tasks }: ProjectChanges,
): Promise<object | null> {
  if (!(await isScripted(accounts, projectId))) return null;
  if (![due, ...tasks.map((task) => task.due)].every(isValidIsoDate)) throw new ExperimentError("A due date doesn't exist.");
  if (!tasks.every((task) => isUuid(task.id))) throw new ExperimentError("A task has an id that can't exist.");

  await updateProject(projectId, due, tasks.map((task): TaskUpdate => ({ id: task.id, dueDate: task.due, done: task.done })));
  return { changed: true };
}

// The same record that the report of a real group is worked out from.
export async function exportProject(accounts: string[], projectId: string): Promise<{ project: ProjectRecord } | null> {
  if (!(await isScripted(accounts, projectId))) return null;
  return { project: projectRecord(await loadReportRows(projectId), new Date()) };
}

async function isScripted(accounts: string[], projectId: string): Promise<boolean> {
  return isUuid(projectId) && areAllTestAccounts(await listMemberEmails(projectId), accounts);
}

// Somebody who was only invited, or whose account is gone, isn't a test account either.
function areAllTestAccounts(emails: (string | null)[], accounts: string[]): boolean {
  return emails.length > 0 && emails.every((email) => email !== null && accounts.includes(email.toLowerCase()));
}

function personWith(email: string, people: TestPerson[]): TestPerson | undefined {
  return people.find((person) => person.email.toLowerCase() === email.toLowerCase());
}

function sizeOf(name: Complexity): TaskSize {
  const size = (Object.keys(COMPLEXITY) as TaskSize[]).find((key) => COMPLEXITY[key] === name);
  if (!size) throw new ExperimentError(`"${name}" isn't a size.`);
  return size;
}

function checkNewProject(accounts: string[], { id, name, due, members, tasks, doc }: NewScriptedProject): void {
  if (members.length < 3) throw new ExperimentError("A project needs at least 3 members.");
  const outsider = members.find((email) => !accounts.includes(email.toLowerCase()));
  if (outsider) throw new ExperimentError(`${outsider} isn't one of the test accounts.`);
  const stranger = tasks.find((task) => !members.includes(task.owner));
  if (stranger) throw new ExperimentError(`"${stranger.title}" belongs to somebody who isn't in the group.`);

  const ids = [id, ...tasks.map((task) => task.id)];
  const dates = [due, ...tasks.map((task) => task.due)];
  if (!ids.every(isUuid) || !dates.every(isValidIsoDate) || !name || !doc.id || !doc.title) {
    throw new ExperimentError("Something is missing in this project.");
  }
}
