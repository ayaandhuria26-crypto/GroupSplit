"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { applyDeduction, undoDeduction } from "@/backend/classes/deductions";
import {
  createClass,
  deleteClass,
  findClass,
  joinClass,
  leaveClass,
  saveClass,
  type ClassProject,
} from "@/backend/classes/queries";
import { confirmDayOff } from "@/backend/daysOff/queries";
import { ProjectQueryError } from "@/backend/projects/queries";
import { loadSubmission } from "@/backend/submission/store";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { requireUser } from "@/middle/auth/session";
import { changeProject, field, typedText } from "@/middle/projects/change";
import { findInviteCode } from "@/middle/projects/invite";
import { CLASS_NAME_MAX, isUuid } from "@/middle/projects/validation";
import { viewReport } from "@/middle/report/views";
import { classPath, CLASSES_PATH } from "./address";
import { deductionViews } from "./deductions";
import { findTaughtProject } from "./load";
import {
  CLASS_GONE,
  friendlyClassError,
  LONG_CLASS_NAME,
  NO_CLASS_NAME,
  NO_CODE,
  NOTHING_TO_APPLY,
  WRONG_CODE,
} from "./messages";
import { findPreset, PRESETS } from "./presets";

export type ClassState = { ok: boolean; message: string; typed?: string; at: number };

function failed(error: unknown): string {
  console.error(error instanceof Error ? error.message : error);
  return friendlyClassError(error instanceof ProjectQueryError ? error.code : undefined);
}

function nameProblem(name: string): string | null {
  if (name === "") return NO_CLASS_NAME;
  return name.length > CLASS_NAME_MAX ? LONG_CLASS_NAME : null;
}

export async function createClassAction(_previous: ClassState | null, formData: FormData): Promise<ClassState> {
  await requireUser(CLASSES_PATH);
  const name = typedText(formData, "name");
  const problem = nameProblem(name);
  if (problem) return { ok: false, message: problem, typed: name, at: Date.now() };

  let classId: string;
  try {
    classId = await createClass(await createSupabaseServerClient(), name);
  } catch (error) {
    return { ok: false, message: failed(error), typed: name, at: Date.now() };
  }
  revalidatePath(CLASSES_PATH);
  redirect(classPath(classId));
}

export async function saveClassAction(_previous: ClassState | null, formData: FormData): Promise<ClassState> {
  const name = typedText(formData, "name");
  const preset = findPreset(field(formData, "preset")) ?? PRESETS[0];
  const message = await changeClass(formData, async (supabase, classId) => {
    const problem = nameProblem(name);
    if (!problem) await saveClass(supabase, classId, { name, weights: preset.weights });
    return problem;
  });
  return { ok: !message, message: message ?? "Saved.", at: Date.now() };
}

export async function deleteClassAction(_previous: ClassState | null, formData: FormData): Promise<ClassState> {
  const message = await changeClass(formData, async (supabase, classId) => {
    await deleteClass(supabase, classId);
    return null;
  });
  if (!message) redirect(CLASSES_PATH);
  return { ok: false, message, at: Date.now() };
}

export async function removeProjectAction(_previous: ClassState | null, formData: FormData): Promise<ClassState> {
  const message = await changeTaughtProject(formData, async ({ supabase, project }) => {
    await leaveClass(supabase, project.id);
    return null;
  });
  if (!message) redirect(classPath(field(formData, "classId")));
  return { ok: false, message, at: Date.now() };
}

export async function confirmDayOffAction(_previous: ClassState | null, formData: FormData): Promise<ClassState> {
  const dayOffId = field(formData, "dayOffId");
  const isYes = field(formData, "answer") === "yes";
  const message = await changeTaughtProject(formData, async ({ supabase, project, userId }) => {
    if (isUuid(dayOffId)) await confirmDayOff(supabase, project.id, dayOffId, isYes ? userId : null);
    return null;
  });
  return { ok: !message, message: message ?? (isYes ? "Confirmed." : "Not confirmed any more."), at: Date.now() };
}

// The percent always comes from the report that was turned in.
export async function deductionAction(_previous: ClassState | null, formData: FormData): Promise<ClassState> {
  const studentId = field(formData, "studentId");
  const isApply = field(formData, "answer") === "apply";

  const message = await changeTaughtProject(formData, async ({ project, userId }) => {
    const submission = project.status === "active" ? null : await loadSubmission(project.id);
    if (!submission || submission.takenBackAt) return NOTHING_TO_APPLY;

    const report = viewReport(submission.report, new Map(), { as: "teacher" });
    const suggested = deductionViews(report, []).find((deduction) => deduction.userId === studentId);
    if (!suggested) return NOTHING_TO_APPLY;

    if (isApply) await applyDeduction({ projectId: project.id, userId: studentId, percent: suggested.percent, teacherId: userId });
    else await undoDeduction(project.id, studentId);
    return null;
  });
  return { ok: !message, message: message ?? (isApply ? "Saved. They see it on their report." : "Undone."), at: Date.now() };
}

// Checks that it's the teacher's own class, and gives back what went wrong, or null.
async function changeClass(
  formData: FormData,
  change: (supabase: SupabaseClient, classId: string) => Promise<string | null>,
): Promise<string | null> {
  const classId = field(formData, "classId");
  const user = await requireUser(CLASSES_PATH);
  let problem: string | null;
  try {
    const supabase = await createSupabaseServerClient();
    const found = isUuid(classId) && (await findClass(supabase, user.id, classId));
    problem = found ? await change(supabase, classId) : CLASS_GONE;
  } catch (error) {
    problem = failed(error);
  }
  revalidatePath(CLASSES_PATH, "layout");
  return problem;
}

async function changeTaughtProject(
  formData: FormData,
  change: (context: { supabase: SupabaseClient; project: ClassProject; userId: string }) => Promise<string | null>,
): Promise<string | null> {
  const user = await requireUser(CLASSES_PATH);
  let problem: string | null;
  try {
    const supabase = await createSupabaseServerClient();
    const found = await findTaughtProject(supabase, user.id, field(formData, "classId"), field(formData, "projectId"));
    problem = found ? await change({ supabase, project: found.project, userId: user.id }) : CLASS_GONE;
  } catch (error) {
    problem = failed(error);
  }
  revalidatePath(CLASSES_PATH, "layout");
  return problem;
}

// The next two are for the group.

export async function joinClassAction(_previous: ClassState | null, formData: FormData): Promise<ClassState> {
  const typed = typedText(formData, "code");
  // Class codes look like invite codes, so people type them in as many ways.
  const code = findInviteCode(typed);
  const message = await changeProject(formData, async ({ supabase, project }) => {
    if (!code) return typed === "" ? NO_CODE : WRONG_CODE;
    try {
      await joinClass(supabase, project.id, code);
      return null;
    } catch (error) {
      return failed(error);
    }
  });
  return { ok: !message, message: message ?? "Your project is in the class.", typed: message ? typed : undefined, at: Date.now() };
}

export async function leaveClassAction(_previous: ClassState | null, formData: FormData): Promise<ClassState> {
  const message = await changeProject(formData, async ({ supabase, project }) => {
    try {
      await leaveClass(supabase, project.id);
      return null;
    } catch (error) {
      return failed(error);
    }
  });
  return { ok: !message, message: message ?? "Your project isn’t in the class any more.", at: Date.now() };
}
