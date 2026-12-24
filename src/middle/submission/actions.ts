"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { requireUser } from "@/middle/auth/session";
import { isUuid } from "@/middle/projects/validation";
import { NOT_FOUND } from "@/middle/report/input/messages";
import { isConcern, TAKING_BACK_FAILED, type Concern } from "./messages";
import { takeBack } from "./takeBack";
import { turnIn, type TurnInResult } from "./turnIn";

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function submitPath(projectId: string): string {
  return `/projects/${projectId}/submit`;
}

export type TurnInState = {
  // What came of the last try. Null before the first one and once it worked.
  problem: Exclude<TurnInResult, { outcome: "done" }> | null;
  // What was typed and decided, so nobody has to do it twice. The email is null
  // before the first try.
  teacherEmail: string | null;
  goAhead: Concern[];
};

export async function turnInAction(_previous: TurnInState, formData: FormData): Promise<TurnInState> {
  const projectId = field(formData, "projectId");
  const user = await requireUser(submitPath(projectId));
  const teacherEmail = field(formData, "teacherEmail");
  const goAhead = formData.getAll("goAhead").filter(isConcern);
  if (!isUuid(projectId)) return { problem: { outcome: "closed", message: NOT_FOUND }, teacherEmail, goAhead };

  const supabase = await createSupabaseServerClient();
  const result = await turnIn({ supabase, projectId, userId: user.id, teacherEmail, goAhead });
  if (result.outcome !== "done") return { problem: result, teacherEmail, goAhead };

  revalidatePath(submitPath(projectId));
  return { problem: null, teacherEmail: null, goAhead: [] };
}

export type TakeBackState = { error?: string };

export async function takeBackAction(_previous: TakeBackState, formData: FormData): Promise<TakeBackState> {
  const projectId = field(formData, "projectId");
  const user = await requireUser(submitPath(projectId));
  if (!isUuid(projectId)) return { error: NOT_FOUND };

  let error: string | null;
  try {
    error = await takeBack(await createSupabaseServerClient(), projectId, user.id);
  } catch (problem) {
    console.error("Taking a project back failed:", problem);
    error = TAKING_BACK_FAILED;
  }
  revalidatePath(submitPath(projectId));
  return error ? { error } : {};
}
