import "server-only";
import { claimSnapshotItems, deleteExpiredCopies } from "@/backend/snapshots/store";
import { removeOldDemos } from "@/middle/demo/cleanUp";
import { removeLeftoverPdfs } from "@/middle/submission/pdfs";
import { checkFile } from "./checkFile";

const BATCH_SIZE = 5;
const MAX_ITEMS_PER_RUN = 40;
// A little under the 2-minute schedule, so a slightly early run still counts.
const MIN_AGE_SECONDS = 100;
// Stop claiming new files before the host's 60-second limit.
const TIME_BUDGET_MS = 35_000;

export type SnapshotRunSummary = {
  checked: number;
  saved: number;
  unchanged: number;
  untracked: number;
  failed: number;
};

export async function runSnapshotJob(maxItems = MAX_ITEMS_PER_RUN): Promise<SnapshotRunSummary> {
  const startedAt = Date.now();
  const summary: SnapshotRunSummary = { checked: 0, saved: 0, unchanged: 0, untracked: 0, failed: 0 };

  while (summary.checked < maxItems && Date.now() - startedAt < TIME_BUDGET_MS) {
    const items = await claimSnapshotItems(BATCH_SIZE, MIN_AGE_SECONDS);
    if (items.length === 0) break;

    const results = await Promise.allSettled(items.map(checkFile));
    results.forEach((result, index) => {
      summary.checked++;
      if (result.status === "fulfilled") {
        summary[result.value]++;
        return;
      }
      summary.failed++;
      const { reason } = result;
      console.error(`Snapshot check failed for ${items[index].id}:`, reason instanceof Error ? reason.message : reason);
    });
  }

  await deleteExpiredCopies();
  await removeLeftoverPdfs(new Date());
  // Made-up projects can wait, so they only get the time that is left.
  if (Date.now() - startedAt < TIME_BUDGET_MS) await tryToRemoveOldDemos();
  return summary;
}

// A demo that can't be deleted now is still there for the next run. It's no
// reason to report the whole job as failed.
async function tryToRemoveOldDemos(): Promise<void> {
  try {
    await removeOldDemos(new Date());
  } catch (error) {
    console.error("Old demos could not be deleted:", error instanceof Error ? error.message : error);
  }
}
