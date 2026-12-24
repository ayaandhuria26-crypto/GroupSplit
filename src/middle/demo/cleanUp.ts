import "server-only";
import { deleteAuthUser, deleteProjects } from "@/backend/account/deletion";
import { forgetAddressesBefore, listOldDemoAccounts } from "@/backend/demo/accounts";
import { listDemoProjects } from "@/backend/demo/project";
import { listProjectFileIds } from "@/backend/projects/settings";
import { removeStoredFile } from "@/backend/storage/files";
import { firstAddressOf } from "./addresses";

const DAY_MS = 24 * 60 * 60 * 1000;

// Ten demos. The job runs every two minutes, so a longer list is soon done.
const ACCOUNTS_AT_ONCE = 40;

// Everything about a demo is gone a day after it started.
export async function removeOldDemos(now: Date): Promise<void> {
  const dayAgo = new Date(now.getTime() - DAY_MS);
  await removeDemos(await listOldDemoAccounts(dayAgo, ACCOUNTS_AT_ONCE));
  await forgetAddressesBefore(firstAddressOf(dayAgo));
}

// Removes demo accounts and every project they started. Something that can't be
// deleted right now doesn't stop the rest. The next run finds it again: an
// account by its age, and a project because the person who started it is gone.
export async function removeDemos(accountIds: string[]): Promise<void> {
  const projectIds = await listDemoProjects(accountIds);
  await finishAll(projectIds.map(removeProject));
  await finishAll(accountIds.map(deleteAuthUser));
}

// The stored PDFs go first. Without the project nothing would point to them.
async function removeProject(projectId: string): Promise<void> {
  for (const fileId of await listProjectFileIds(projectId)) await removeStoredFile(fileId);
  await deleteProjects([projectId]);
}

async function finishAll(deletions: Promise<void>[]): Promise<void> {
  for (const result of await Promise.allSettled(deletions)) {
    if (result.status === "fulfilled") continue;
    const { reason } = result;
    console.error("Part of a demo could not be deleted:", reason instanceof Error ? reason.message : reason);
  }
}
