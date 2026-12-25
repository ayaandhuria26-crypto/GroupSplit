import "server-only";
import { findProjectClass } from "@/backend/classes/queries";
import type { StoredReport } from "@/backend/report/types";
import { loadSubmission, type Submission } from "@/backend/submission/store";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { findTaskProject, type TaskProject } from "@/backend/tasks/queries";
import { requireUser } from "@/middle/auth/session";
import type { FileKind } from "@/middle/files/rules";
import { requestOrigin } from "@/middle/projects/home";
import { isUuid } from "@/middle/projects/validation";
import { currentReport } from "@/middle/report/service";
import type { ChecklistItem } from "./checklist";
import { loadChecklist } from "./loadChecklist";
import { lastMomentToTakeBack } from "./takeBack";

export type OpenProject = {
  status: "open";
  checklist: ChecklistItem[];
  // Set when the group took it back to change something.
  takenBackAt: string | null;
  // The address from the last time, so nobody has to type it again.
  teacherEmail: string | null;
};

export type TurnedInProject = {
  status: "turned in";
  submittedAt: string;
  // "You" or a name. Null when that person isn't in the group any more.
  submittedBy: string | null;
  groupSize: number;
  teacherEmail: string | null;
  // The teacher's page, as a link on this site and as an address to send.
  teacherPath: string;
  teacherLink: string;
  files: { id: string; title: string; kind: FileKind | null; pdfPath: string | null; problem: string | null }[];
  // What wasn't finished, one sentence each.
  openChecks: string[];
  // Null when it's too late.
  takeBackUntil: string | null;
};

export type SubmitPageData = {
  projectId: string;
  projectName: string;
  dueDate: string | null;
  // The teacher of a class sees the project there, without any link.
  schoolClass: { name: string; teacherName: string } | null;
} & (
  | OpenProject
  | TurnedInProject
  // Archived without ever being turned in.
  | { status: "closed" }
);

// Null means "not found or not yours"; the page shows the same 404 for both.
export async function loadSubmitPage(projectId: string): Promise<SubmitPageData | null> {
  const user = await requireUser(`/projects/${projectId}/submit`);
  if (!isUuid(projectId)) return null;

  const supabase = await createSupabaseServerClient();
  const [project, found] = await Promise.all([findTaskProject(supabase, projectId), findProjectClass(supabase, projectId)]);
  if (!project?.members.some(({ userId }) => userId === user.id)) return null;

  const about = {
    projectId,
    projectName: project.name,
    dueDate: project.dueDate,
    schoolClass: found && { name: found.name, teacherName: found.teacherName },
  };

  if (project.status === "active") {
    const [submission, report] = await Promise.all([loadSubmission(projectId), reportOrNull(projectId)]);
    return {
      ...about,
      status: "open",
      checklist: await loadChecklist(supabase, project, user.id, report),
      takenBackAt: submission && submission.takenBackAt,
      teacherEmail: submission && submission.teacherEmail,
    };
  }

  const submission = await loadSubmission(projectId);
  // After taking it back there is nothing left to show.
  if (!submission || submission.takenBackAt) return { ...about, status: "closed" };
  return { ...about, ...turnedIn(project, submission, user.id, await requestOrigin()) };
}

function turnedIn(project: TaskProject, submission: Submission, viewerId: string, origin: string): TurnedInProject {
  const teacherPath = `/t/${submission.token}`;
  const person = project.members.find(({ userId }) => userId === submission.submittedBy);
  const lastMoment = lastMomentToTakeBack(submission.submittedAt);

  return {
    status: "turned in",
    submittedAt: submission.submittedAt,
    submittedBy: person ? (person.userId === viewerId ? "You" : person.name) : null,
    groupSize: project.members.length,
    teacherEmail: submission.teacherEmail,
    teacherPath,
    teacherLink: `${origin}${teacherPath}`,
    files: submission.files.map(({ id, title, kind, storedFileId, problem }) => ({
      id,
      title,
      kind,
      pdfPath: storedFileId && `${teacherPath}/files/${id}`,
      problem,
    })),
    // The report itself has everyone's private parts in it, so nothing else of it leaves the server.
    openChecks: submission.report.openChecks.map(({ text }) => text),
    takeBackUntil: project.status === "submitted" && lastMoment > new Date() ? lastMoment.toISOString() : null,
  };
}

// The page still opens without the report. Then only the checklist knows less.
async function reportOrNull(projectId: string): Promise<StoredReport | null> {
  try {
    return await currentReport(projectId);
  } catch (error) {
    console.error("The checklist has no report:", error instanceof Error ? error.message : error);
    return null;
  }
}
