import type { ReportRows } from "@/backend/report/rows";
import type { StoredReport, TaskTally } from "@/backend/report/types";
import type { ProjectRecord, ScoringResult } from "@/backend/scoring/types";

// Puts the answer from scoring/ together with the things that need no scoring.
export function buildReport(rows: ReportRows, record: ProjectRecord, result: ScoringResult, now: Date): StoredReport {
  const { members, days } = record;
  const scored = new Map(result.files.map((file) => [file.id, file]));
  const gapsOf = Map.groupBy(rows.gaps, (gap) => gap.linked_item_id);

  return {
    madeAt: now.toISOString(),
    members,
    neverJoined: rows.members.filter((member) => member.joined_at === null).length,
    firstDay: days[0],
    lastDay: days[days.length - 1],
    weights: record.weights,
    ratingsOn: rows.project.peer_rating_enabled,
    raters: new Set(record.ratings.map(({ rater }) => rater)).size,
    signals: result.signals,
    withRatings: result.shares && { shares: result.shares, deductions: result.deductions },
    withoutRatings: result.evidence && { shares: result.evidence, deductions: result.evidence_deductions },
    fairRange: result.fair_range,
    flags: result.flags,
    days: result.days,
    tasks: Object.fromEntries(members.map((member) => [member, tally(record.tasks, member)])),
    sizeSources: countSizeSources(rows.tasks),
    files: rows.files.map(({ id, title, mime_type }) => {
      const { wrote = {}, edited = {}, shared: together = {}, text = [], slides = [] } = scored.get(id) ?? {};
      return {
        id,
        title: title ?? "Untitled file",
        mimeType: mime_type,
        wrote,
        edited,
        together,
        text,
        slides,
        gaps: (gapsOf.get(id) ?? []).map(({ gap_from, gap_to, reason }) => ({ from: gap_from, to: gap_to, reason })),
      };
    }),
  };
}

function tally(tasks: ProjectRecord["tasks"], member: string): TaskTally {
  const own = tasks.filter((task) => task.owner === member);
  const done = own.filter((task) => task.completed_day !== null);
  const isLate = ({ completed_day, due_date }: ProjectRecord["tasks"][number]) =>
    completed_day !== null && due_date !== null && completed_day > due_date;

  return {
    total: own.length,
    done: done.length,
    onTime: done.filter((task) => !isLate(task)).length,
    notAgreed: done.filter((task) => !task.agreed).length,
  };
}

function countSizeSources(tasks: ReportRows["tasks"]): StoredReport["sizeSources"] {
  const counts: StoredReport["sizeSources"] = {};
  for (const { size_source } of tasks) counts[size_source] = (counts[size_source] ?? 0) + 1;
  return counts;
}
