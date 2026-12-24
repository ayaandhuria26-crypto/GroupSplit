import "server-only";
import { loadPeopleNames } from "@/backend/report/names";
import { loadSubmission } from "@/backend/submission/store";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { findTaskProject, type TaskProject } from "@/backend/tasks/queries";
import { requireUser } from "@/middle/auth/session";
import { isUuid } from "@/middle/projects/validation";
import { loadReportInput, type ReportInput } from "./input/load";
import { currentReport } from "./service";
import type { ReportView, StoredReport } from "./types";
import { viewReport } from "./views";

export type ReportPageData = {
  projectId: string;
  projectName: string;
  // When the report on this page was turned in. Null for one that can still change.
  turnedInAt: string | null;
  // Null when it can't be worked out right now.
  view: ReportView | null;
  input: ReportInput;
};

export function reportPath(projectId: string): string {
  return `/projects/${projectId}/report`;
}

// The report page of someone in the group. Null means "not found or not yours";
// the page shows the same 404 for both.
export async function loadReportPage(projectId: string): Promise<ReportPageData | null> {
  const user = await requireUser(reportPath(projectId));
  if (!isUuid(projectId)) return null;

  const supabase = await createSupabaseServerClient();
  const project = await findTaskProject(supabase, projectId);
  if (!project?.members.some(({ userId }) => userId === user.id)) return null;

  const found = await reportFor(project, user.id);
  const input = await loadReportInput({
    supabase,
    projectId,
    isOpen: project.status === "active",
    // Someone may have left after turning in. Everyone keeps the colour they
    // have in the report.
    members: found ? found.view.people.map(({ id, name }) => ({ userId: id, name })) : project.members,
    viewerId: user.id,
    report: found && found.report,
  });

  return {
    projectId,
    projectName: project.name,
    turnedInAt: found && found.turnedInAt,
    view: found && found.view,
    // What people answered is deleted together with their account, so "no
    // answer" would be wrong about them.
    input: { ...input, answers: input.answers.filter(({ userId }) => !found || found.names.has(userId)) },
  };
}

// Null when it doesn't work. The forms on the page don't need the report, so
// the page still opens.
async function reportFor(project: TaskProject, viewerId: string) {
  try {
    const { report, turnedInAt } = await findReport(project);
    const names = await loadPeopleNames(report.members);
    return { report, turnedInAt, names, view: viewReport(report, names, { as: "student", id: viewerId }) };
  } catch (error) {
    console.error("The report could not be shown:", error instanceof Error ? error.message : error);
    return null;
  }
}

// A project that is turned in keeps the report it was turned in with.
async function findReport({ id, status }: TaskProject): Promise<{ report: StoredReport; turnedInAt: string | null }> {
  const submission = status === "active" ? null : await loadSubmission(id);
  // The group can take a project back, and then the frozen report is empty.
  if (submission && !submission.takenBackAt) return { report: submission.report, turnedInAt: submission.submittedAt };
  return { report: await currentReport(id), turnedInAt: null };
}
