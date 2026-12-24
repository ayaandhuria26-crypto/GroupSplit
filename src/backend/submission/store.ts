import "server-only";
import type { StoredReport } from "../report/types";
import { createSupabaseAdminClient } from "../supabase/admin";

// What a group turned in. It holds the whole report with everyone's private
// parts, so everything here uses the secret key. The caller must have checked
// who is asking, and viewReport() decides which part of the report they see.

export type FrozenFile = {
  // The linked file it was made from.
  id: string;
  title: string;
  kind: "document" | "presentation" | null;
  // Null when there is no PDF. Then "problem" says why.
  storedFileId: string | null;
  problem: string | null;
};

// Something that wasn't finished when the project was turned in.
export type OpenCheck = { key: string; text: string };

export type FrozenReport = StoredReport & { openChecks: OpenCheck[] };

export type Submission = {
  projectId: string;
  // Empty while the group has taken the project back, so look at takenBackAt first.
  report: FrozenReport;
  files: FrozenFile[];
  // The last part of the teacher's link.
  token: string;
  teacherEmail: string | null;
  submittedAt: string;
  submittedBy: string | null;
  takenBackAt: string | null;
};

type SubmissionRow = {
  project_id: string;
  report: FrozenReport;
  frozen_files: FrozenFile[];
  teacher_link_token: string;
  teacher_email: string | null;
  submitted_at: string;
  submitted_by: string | null;
  taken_back_at: string | null;
};

const COLUMNS =
  "project_id, report, frozen_files, teacher_link_token, teacher_email, submitted_at, submitted_by, taken_back_at";

// Null when the project was never turned in.
export async function loadSubmission(projectId: string): Promise<Submission | null> {
  return findSubmission("project_id", projectId);
}

export async function loadSubmissionByToken(token: string): Promise<Submission | null> {
  return findSubmission("teacher_link_token", token);
}

async function findSubmission(column: "project_id" | "teacher_link_token", value: string): Promise<Submission | null> {
  const { data, error } = await createSupabaseAdminClient()
    .from("submissions")
    .select(COLUMNS)
    .eq(column, value)
    .maybeSingle<SubmissionRow>();

  if (error) throw new Error(`Could not load what was turned in: ${error.message}`);
  return (
    data && {
      projectId: data.project_id,
      report: data.report,
      files: data.frozen_files,
      token: data.teacher_link_token,
      teacherEmail: data.teacher_email,
      submittedAt: data.submitted_at,
      submittedBy: data.submitted_by,
      takenBackAt: data.taken_back_at,
    }
  );
}

// The database says this when someone else was faster.
const NOT_POSSIBLE_ANY_MORE = "GS410";

// Closes the project and keeps everything in one go. False when it isn't open
// any more, for example because a teammate pressed the button at the same moment.
export async function saveSubmission(input: {
  projectId: string;
  userId: string;
  report: FrozenReport;
  files: FrozenFile[];
  teacherEmail: string | null;
  // Only used the first time. After taking a project back, the link stays the same.
  newToken: string;
}): Promise<boolean> {
  const { error } = await createSupabaseAdminClient().rpc("submit_project", {
    p_project_id: input.projectId,
    p_user_id: input.userId,
    p_report: input.report,
    p_files: input.files,
    p_teacher_email: input.teacherEmail,
    p_new_token: input.newToken,
  });
  if (error?.code === NOT_POSSIBLE_ANY_MORE) return false;
  if (error) throw new Error(`Could not turn the project in: ${error.message}`);
  return true;
}

// Opens the project again and empties the saved report and the list of files.
// False when that isn't possible any more: 30 days have passed, or it's open already.
export async function takeBackSubmission(projectId: string, userId: string): Promise<boolean> {
  const { error } = await createSupabaseAdminClient().rpc("take_back_project", {
    p_project_id: projectId,
    p_user_id: userId,
  });
  if (error?.code === NOT_POSSIBLE_ANY_MORE) return false;
  if (error) throw new Error(`Could not take the project back: ${error.message}`);
  return true;
}
