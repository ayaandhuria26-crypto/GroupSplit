import "server-only";
import { loadFingerprint, loadReportRows } from "@/backend/report/rows";
import { loadSavedReport, saveReport } from "@/backend/report/store";
import type { StoredReport } from "@/backend/report/types";
import { scoreProject } from "@/backend/scoring/engine";
import { schoolDay } from "@/middle/projects/schoolDay";
import { buildReport } from "./buildReport";
import { projectRecord } from "./projectRecord";

// The newest report of an open project. It holds everyone's private parts, so
// the caller must have checked who is asking and pass it through viewReport().
// Throws when the scoring doesn't work.
export async function currentReport(projectId: string): Promise<StoredReport> {
  const now = new Date();
  // Which version of the site this is. Vercel sets it; a laptop has none.
  const version = process.env.VERCEL_GIT_COMMIT_SHA;
  if (!version) return makeReport(projectId, now);

  // The same data, code and day give the same report, so it can be reused. The
  // fingerprint is taken first: if something changes right after, the next
  // visitor gets a new report.
  const [data, saved] = await Promise.all([loadFingerprint(projectId), loadSavedReport(projectId)]);
  const fingerprint = [data, version, schoolDay(now)].join(" ");
  if (saved?.fingerprint === fingerprint) return saved.report;

  const report = await makeReport(projectId, now);
  await saveReport(projectId, fingerprint, report).catch((error) => {
    console.error(error instanceof Error ? error.message : "Saving the report failed");
  });
  return report;
}

async function makeReport(projectId: string, now: Date): Promise<StoredReport> {
  const rows = await loadReportRows(projectId);
  const record = projectRecord(rows, now);
  return buildReport(rows, record, await scoreProject(record), now);
}
