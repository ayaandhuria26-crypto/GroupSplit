"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { createProject, joinProjectByCode, listVisibleProjects, ProjectQueryError } from "@/backend/projects/queries";
import { requireUser } from "@/middle/auth/session";
import { friendlyProjectError, GENERIC_ERROR } from "./errors";
import { findInviteCode } from "./invite";
import { validateNewProject, type NewProjectFieldErrors } from "./validation";

export type CreateProjectState = {
  error?: string;
  fieldErrors?: NewProjectFieldErrors;
  values?: { name: string; className: string; dueDate: string };
};

export type JoinProjectState = {
  error?: string;
  code?: string;
  alreadyIn?: { id: string; name: string };
};

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function messageFor(error: unknown): string {
  if (error instanceof ProjectQueryError) {
    console.error(error.message);
    return friendlyProjectError(error.code);
  }
  console.error(error);
  return GENERIC_ERROR;
}

export async function createProjectAction(
  _previous: CreateProjectState,
  formData: FormData,
): Promise<CreateProjectState> {
  await requireUser("/projects/new");

  const values = {
    name: field(formData, "name"),
    className: field(formData, "className"),
    dueDate: field(formData, "dueDate"),
  };

  const result = validateNewProject(values);
  if (!result.ok) return { fieldErrors: result.errors, values };

  let projectId: string;
  try {
    const supabase = await createSupabaseServerClient();
    projectId = await createProject(supabase, result.value);
  } catch (error) {
    return { error: messageFor(error), values };
  }

  // redirect() works by throwing, so it stays outside the try block.
  redirect(`/projects/${projectId}`);
}

export async function joinProjectAction(
  _previous: JoinProjectState,
  formData: FormData,
): Promise<JoinProjectState> {
  const raw = field(formData, "code");
  const code = findInviteCode(raw);

  await requireUser(code ? `/join/${code}` : "/join");

  if (!raw.trim()) return { error: "Type the code first. It looks like 7F3A-09BC." };
  if (!code) {
    return { error: "That isn't an invite code. A code has 8 letters and numbers, like 7F3A-09BC.", code: raw };
  }

  let projectId: string;
  let alreadyIn: JoinProjectState["alreadyIn"];
  try {
    const supabase = await createSupabaseServerClient();
    // Someone typing the code of a project they're in probably meant another
    // one, so we say so. An invite link just opens the project: people keep it
    // as a bookmark.
    const mine = formData.has("fromLink") ? [] : await listVisibleProjects(supabase);
    projectId = await joinProjectByCode(supabase, code);
    alreadyIn = mine.find((project) => project.id === projectId);
  } catch (error) {
    return { error: messageFor(error), code };
  }

  if (alreadyIn) return { alreadyIn: { id: alreadyIn.id, name: alreadyIn.name }, code };
  redirect(`/projects/${projectId}`);
}
