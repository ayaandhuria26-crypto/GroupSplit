import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadSubmission, takeBackSubmission } from "@/backend/submission/store";
import { findTaskProject } from "@/backend/tasks/queries";
import { NOT_FOUND } from "@/middle/report/input/messages";
import { ARCHIVED, OPEN_ALREADY, TOO_LATE } from "./messages";
import { removePdfs } from "./pdfs";

// The database allows it for just as long, because the saved copies of the
// files are deleted then.
const DAYS_TO_TAKE_BACK = 30;

export function lastMomentToTakeBack(submittedAt: string): Date {
  return new Date(Date.parse(submittedAt) + DAYS_TO_TAKE_BACK * 24 * 60 * 60 * 1000);
}

// Opens a project again that was turned in. The teacher's link stays the same,
// but there is nothing behind it until the group turns in again.
// Answers what went wrong, or null when it worked.
export async function takeBack(supabase: SupabaseClient, projectId: string, userId: string): Promise<string | null> {
  const project = await findTaskProject(supabase, projectId);
  if (!project?.members.some((member) => member.userId === userId)) return NOT_FOUND;
  if (project.status === "archived") return ARCHIVED;

  // Taking it back empties the list of PDFs, so it has to be read before that.
  const submission = project.status === "submitted" ? await loadSubmission(project.id) : null;
  if (!submission) return OPEN_ALREADY;
  if (!(await takeBackSubmission(project.id, userId))) {
    return lastMomentToTakeBack(submission.submittedAt) < new Date() ? TOO_LATE : OPEN_ALREADY;
  }

  await removePdfs(submission.files.flatMap(({ storedFileId }) => (storedFileId ? [storedFileId] : [])));
  return null;
}
