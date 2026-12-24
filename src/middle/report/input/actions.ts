"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { ProjectQueryError } from "@/backend/projects/queries";
import { addReportComment, deleteReportComment, saveConfirmation, saveMyRatings } from "@/backend/report/input";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { findTaskProject, type TaskProject } from "@/backend/tasks/queries";
import { requireUser } from "@/middle/auth/session";
import { isUuid } from "@/middle/projects/validation";
import { currentReport } from "../service";
import { groupPercents, numbersChanged, parseSeenPercents } from "./confirmations";
import {
  COMMENT_MAX,
  EMPTY_COMMENT,
  friendlyInputError,
  LONG_COMMENT,
  NO_NUMBERS,
  NOT_FOUND,
  NUMBERS_CHANGED,
  TURNED_IN,
} from "./messages";
import { checkRatings, typedPoints } from "./ratings";

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

type Change = { supabase: SupabaseClient; project: TaskProject; userId: string };

// Every form on the report page comes through here. It checks who is asking and
// that the project is still open, and gives back what went wrong, or null.
async function changeReport(formData: FormData, change: (context: Change) => Promise<string | null>): Promise<string | null> {
  const projectId = field(formData, "projectId");
  const reportPath = `/projects/${projectId}/report`;
  const user = await requireUser(reportPath);
  if (!isUuid(projectId)) return NOT_FOUND;

  let problem: string | null;
  try {
    const supabase = await createSupabaseServerClient();
    const project = await findTaskProject(supabase, projectId);

    if (!project?.members.some(({ userId }) => userId === user.id)) problem = NOT_FOUND;
    else if (project.status !== "active") problem = TURNED_IN;
    else problem = await change({ supabase, project, userId: user.id });
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    problem = friendlyInputError(error instanceof ProjectQueryError ? error.code : undefined);
  }

  // A new page would come without the forms, so this message and what somebody
  // typed would be lost.
  if (problem === TURNED_IN) return problem;

  revalidatePath(reportPath);
  revalidatePath(`/projects/${projectId}/submit`);
  return problem;
}

export type RatingsState = {
  error?: string;
  // The teammates whose box has to change.
  wrong?: string[];
  // What was sent, by teammate.
  typed?: Record<string, string>;
};

export async function saveRatingsAction(_previous: RatingsState, formData: FormData): Promise<RatingsState> {
  const typed = typedPoints(formData);
  let wrong: string[] = [];

  const error = await changeReport(formData, async ({ supabase, project, userId }) => {
    const teammates = project.members.map((member) => member.userId).filter((id) => id !== userId);
    const check = checkRatings(typed, teammates);
    if (!check.ok) {
      wrong = check.wrong;
      return check.error;
    }
    await saveMyRatings(supabase, project.id, check.points);
    return null;
  });

  return error ? { error, wrong, typed } : { typed };
}

export type ConfirmState = { error?: string };

export async function confirmReportAction(_previous: ConfirmState, formData: FormData): Promise<ConfirmState> {
  const error = await changeReport(formData, async ({ project, userId }) => {
    const percents = groupPercents(await currentReport(project.id));
    if (!percents) return NO_NUMBERS;
    // Nobody should say yes to numbers they haven't seen.
    if (numbersChanged(parseSeenPercents(formData.getAll("seen")), percents)) return NUMBERS_CHANGED;

    await saveConfirmation(project.id, userId, percents);
    return null;
  });
  return error ? { error } : {};
}

export type CommentState = {
  ok: boolean;
  message: string;
  // What was written, when it couldn't be saved.
  body?: string;
  // Makes two answers with the same text different.
  at: number;
};

export async function addReportCommentAction(_previous: CommentState | null, formData: FormData): Promise<CommentState> {
  // A form sends line breaks as two characters, and people count them as one.
  const body = field(formData, "body").replaceAll("\r\n", "\n").trim();

  const error = await changeReport(formData, async ({ supabase, project, userId }) => {
    if (body === "") return EMPTY_COMMENT;
    if (body.length > COMMENT_MAX) return LONG_COMMENT;
    await addReportComment(supabase, project.id, userId, body);
    return null;
  });

  if (error) return { ok: false, message: error, body, at: Date.now() };
  return { ok: true, message: "Your comment was added.", at: Date.now() };
}

export async function deleteReportCommentAction(_previous: CommentState | null, formData: FormData): Promise<CommentState> {
  const error = await changeReport(formData, async ({ supabase, project }) => {
    const commentId = field(formData, "commentId");
    // One that is gone already, maybe from another tab, needs no message.
    if (isUuid(commentId)) await deleteReportComment(supabase, project.id, commentId);
    return null;
  });
  return { ok: !error, message: error ?? "Your comment was deleted.", at: Date.now() };
}
