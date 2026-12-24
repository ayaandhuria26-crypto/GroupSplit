import "server-only";
import { randomBytes } from "node:crypto";
import { createDemoAccounts, findDemoAccounts, signInToDemo } from "@/backend/demo/accounts";
import { writeDemoProject } from "@/backend/demo/project";
import { saveConfirmation } from "@/backend/report/input";
import { groupPercents } from "@/middle/report/input/confirmations";
import { currentReport } from "@/middle/report/service";
import { newAddresses } from "./addresses";
import { removeDemos } from "./cleanUp";
import { demoProject } from "./project";
import { CONFIRMED_BY, NAMES, PEOPLE, VISITOR, type Person } from "./story";

// Makes a group and its project for one visit, signs the visitor in as one of
// them, and returns the project's id. The caller must have checked the password.
// When any step fails, everything made so far is deleted again.
export async function startDemo(now = new Date()): Promise<string> {
  const emails = newAddresses(PEOPLE, now);
  const visitor = PEOPLE.indexOf(VISITOR);
  // Only used once, a few lines below. Nobody ever sees it.
  const password = randomBytes(32).toString("base64url");

  try {
    const accountIds = await createDemoAccounts(
      PEOPLE.map((person, index) => ({
        email: emails[index],
        name: NAMES[person],
        // No password for the teammates, so nobody can sign in as one of them.
        password: index === visitor ? password : undefined,
      })),
    );
    const ids = Object.fromEntries(PEOPLE.map((person, index) => [person, accountIds[index]])) as Record<Person, string>;

    const demo = demoProject(ids, now);
    await writeDemoProject(demo);
    await Promise.all([confirmReport(demo.project.id, ids[CONFIRMED_BY]), signInToDemo(emails[visitor], password)]);
    return demo.project.id;
  } catch (error) {
    await undo(emails);
    throw error;
  }
}

// A teammate says the report looks right, about the numbers the scoring really
// gives. The demo also works without that.
async function confirmReport(projectId: string, userId: string): Promise<void> {
  try {
    const percents = groupPercents(await currentReport(projectId));
    if (percents) await saveConfirmation(projectId, userId, percents);
  } catch (error) {
    console.error("The demo's report could not be confirmed:", error instanceof Error ? error.message : error);
  }
}

// By address, because the ids aren't known yet when making the accounts fails.
// What is still left after this is deleted a day later, like any demo.
async function undo(emails: string[]): Promise<void> {
  try {
    await removeDemos(await findDemoAccounts(emails));
  } catch (error) {
    console.error("A demo that didn't work could not be deleted:", error instanceof Error ? error.message : error);
  }
}
