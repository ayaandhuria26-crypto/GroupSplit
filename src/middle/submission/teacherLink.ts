import "server-only";
import { cache } from "react";
import { loadPeopleNames } from "@/backend/report/names";
import { loadSubmissionByToken, type FrozenFile, type Submission } from "@/backend/submission/store";
import { findTurnedInProject, findVisitor, type TurnedInProject, type Visitor } from "@/backend/submission/teacherPage";
import { createSupabaseAdminClient } from "@/backend/supabase/admin";
import { listUploads } from "@/backend/uploads/queries";
import { withNext } from "@/middle/auth/redirects";
import { getSessionUser } from "@/middle/auth/session";
import { loadInputRows, reportInput, type InputRows, type ReportInput } from "@/middle/report/input/load";
import type { ReportView } from "@/middle/report/types";
import { viewReport } from "@/middle/report/views";
import { uploadViews, type UploadView } from "@/middle/uploads/view";
import { buildTimeline, type Timeline } from "./timeline";

// The page a group sends to its teacher. The link is the only key to it: it
// opens without an account, so it shows only what the group may see too. A
// teacher who signs in also gets everyone's private parts.

export type TeacherPageData = {
  projectName: string;
  className: string | null;
  dueDate: string | null;
  turnedInAt: string;
  // What wasn't finished at that moment, as sentences.
  leftOpen: string[];
  viewer: "teacher" | "link";
  isDemo: boolean;
  signIn: SignIn | null;
  report: ReportView;
  // What the group said about it.
  answers: ReportInput;
  files: TeacherFile[];
  // Photos and other work that isn't in a Google file.
  uploads: UploadView[];
  timeline: Timeline;
};

// Where the teacher can sign in to see more. "otherAccount" is for somebody who
// is signed in already, but not with the address the group typed in.
export type SignIn = { href: string; otherAccount: boolean };

export type TeacherFile = Pick<FrozenFile, "id" | "title" | "kind" | "problem"> & {
  // Null when there is no PDF. Then "problem" says why.
  href: string | null;
};

export type TeacherLink =
  | { state: "taken_back"; projectName: string }
  | { state: "turned_in"; page: TeacherPageData };

// Null when nothing was ever turned in with this link.
export const loadTeacherLink = cache(async (token: string): Promise<TeacherLink | null> => {
  const submission = await findByLink(token);
  const project = submission && (await findTurnedInProject(submission.projectId));
  if (!submission || !project) return null;
  if (submission.takenBackAt) return { state: "taken_back", projectName: project.name };

  const user = await getSessionUser();
  const visitor = user && (await findVisitor(user.id));
  const viewer = isTeacher(visitor, project, submission) ? "teacher" : "link";

  return {
    state: "turned_in",
    page: await loadTurnedIn(submission, project, viewer, viewer === "teacher" ? null : signInFor(submission, project, visitor)),
  };
});

// Everything there is to see of a project that is turned in. The caller must
// have checked who is asking.
export async function loadTurnedIn(
  submission: Submission,
  project: TurnedInProject,
  viewer: "teacher" | "link",
  signIn: SignIn | null = null,
): Promise<TeacherPageData> {
  const { report, projectId } = submission;
  const admin = createSupabaseAdminClient();
  const [names, uploads, rows] = await Promise.all([
    loadPeopleNames(report.members),
    listUploads(admin, projectId),
    loadInputRows(admin, projectId, null),
  ]);
  const view = viewReport(report, names, { as: viewer });

  return {
    projectName: project.name,
    className: project.className,
    dueDate: project.dueDate,
    turnedInAt: submission.submittedAt,
    leftOpen: report.openChecks.map(({ text }) => text),
    viewer,
    isDemo: project.isDemo,
    signIn,
    report: view,
    answers: answersFor(rows, submission, view, names),
    files: submission.files.map((file) => toTeacherFile(file, submission.token)),
    uploads: uploadViews(
      uploads,
      view.people.map(({ id, name }) => ({ userId: id, name })),
      null,
      `/t/${submission.token}/uploads`,
    ),
    timeline: buildTimeline(report, view.people, viewer),
  };
}

const LINK_TOKEN = /^[A-Za-z0-9_-]{20,100}$/;

// Anything that doesn't look like the end of one of our links never gets as far
// as the database.
export async function findByLink(token: string): Promise<Submission | null> {
  return LINK_TOKEN.test(token) ? loadSubmissionByToken(token) : null;
}

// Decides who gets the teacher's version of a project.
export function isTeacher(
  visitor: Visitor | null,
  project: Pick<TurnedInProject, "isDemo">,
  submission: Pick<Submission, "teacherEmail" | "takenBackAt" | "report">,
): boolean {
  if (!visitor || submission.takenBackAt) return false;
  // Demo accounts and real ones never get to see each other's private parts.
  if (visitor.isDemo !== project.isDemo) return false;
  // Everybody in a demo project is made up, so whoever tries it out may see this too.
  if (project.isDemo) return true;
  // Someone in the group who typed in their own address isn't the teacher.
  if (submission.report.members.includes(visitor.id)) return false;

  const address = cleaned(visitor.schoolEmail);
  return address !== "" && address === cleaned(submission.teacherEmail ?? "");
}

function cleaned(address: string): string {
  return address.trim().toLowerCase();
}

// Null when signing in wouldn't show anybody more than this.
function signInFor(
  { teacherEmail, token }: Submission,
  { isDemo }: TurnedInProject,
  visitor: Visitor | null,
): SignIn | null {
  if (!teacherEmail || isDemo) return null;
  // Google first asks which account to use, also when somebody is signed in.
  return { href: withNext("/auth/google", `/t/${token}`), otherAccount: visitor !== null };
}

function answersFor(
  rows: InputRows,
  { report }: Submission,
  { people }: ReportView,
  names: ReadonlyMap<string, string>,
): ReportInput {
  const input = reportInput(rows, {
    // Only the group's own forms need it.
    projectId: "",
    isOpen: false,
    members: people.map(({ id, name }) => ({ userId: id, name })),
    viewerId: null,
    report,
  });

  return {
    ...input,
    // What people answered is deleted together with their account, so "no
    // answer" would be wrong about them.
    answers: input.answers.filter(({ userId }) => names.has(userId)),
  };
}

function toTeacherFile({ id, title, kind, storedFileId, problem }: FrozenFile, token: string): TeacherFile {
  return { id, title, kind, problem, href: storedFileId && `/t/${token}/files/${id}` };
}
