import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { listFileTracking, listLinkedFiles, type FileTracking, type LinkedFile } from "@/backend/files/queries";
import { listConfirmations, listReportComments } from "@/backend/report/input";
import { listProjectTasks, type JoinedMember, type TaskProject } from "@/backend/tasks/queries";
import { groupAnswers, groupPercents } from "@/middle/report/input/confirmations";
import type { StoredReport } from "@/middle/report/types";
import { shortNames } from "@/middle/tasks/names";
import { checklist, type ChecklistInput, type ChecklistItem } from "./checklist";

// report is null when it couldn't be worked out.
export async function loadChecklist(
  supabase: SupabaseClient,
  project: TaskProject,
  viewerId: string,
  report: StoredReport | null,
): Promise<ChecklistItem[]> {
  const [tasks, links, tracking, confirmations, comments] = await Promise.all([
    listProjectTasks(supabase, project.id),
    listLinkedFiles(supabase, project.id),
    listFileTracking(supabase, project.id),
    listConfirmations(supabase, project.id),
    listReportComments(supabase, project.id),
  ]);
  const percents = report && groupPercents(report);

  return checklist({
    projectId: project.id,
    members: shortNames(project.members, viewerId),
    tasks,
    files: links.toReversed().map((link) => ({
      title: link.title ?? "Untitled file",
      tracking: trackingOf(link, tracking.get(link.id), project.members),
    })),
    answers: groupAnswers(project.members, viewerId, { confirmations, comments, percents }),
    numbers: !report ? "unknown" : percents ? "there" : "none",
  });
}

// Checks that run late are our problem and don't count: when the group turns in,
// every file is read once more anyway.
function trackingOf(
  { linkedBy }: LinkedFile,
  tracking: FileTracking | undefined,
  members: readonly JoinedMember[],
): ChecklistInput["files"][number]["tracking"] {
  // Nobody's Google access is used after they left the group.
  if (!members.some(({ userId }) => userId === linkedBy)) return "interrupted";

  const openGap = tracking?.gaps.find((gap) => gap.to === null);
  // A gap that belongs to someone else is from before the file was linked again.
  if (openGap) return openGap.userId === linkedBy ? "interrupted" : "waiting";
  return tracking?.lastCheckedAt ? "works" : "waiting";
}
