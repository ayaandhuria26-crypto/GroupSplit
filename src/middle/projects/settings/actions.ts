"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deleteProjects } from "@/backend/account/deletion";
import { findProject, ProjectQueryError } from "@/backend/projects/queries";
import {
  allowBackIn,
  deleteProject,
  listProjectFileIds,
  NOTHING_CHANGED,
  removeFromProject,
  replaceInviteCode,
  updateProjectDetails,
} from "@/backend/projects/settings";
import { removeStoredFile } from "@/backend/storage/files";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { isDeleteConfirmed } from "@/middle/account/deletion";
import { requireUser } from "@/middle/auth/session";
import { isUuid, validateNewProject, type NewProjectFieldErrors } from "../validation";
import { startedProject } from "./buildSettings";
import { isLastPerson, settingsPath } from "./load";
import { failedKey, failedMessage, type DoneKey, type FailedKey } from "./messages";

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function failure(error: unknown): FailedKey {
  console.error(error instanceof Error ? error.message : error);
  return failedKey(error instanceof ProjectQueryError ? error.code : undefined);
}

// The database refuses to change a closed project too, but it doesn't say why.
// The page may have been open since before a teammate turned the project in.
async function mustBeOpen(supabase: SupabaseClient, projectId: string): Promise<void> {
  const project = await findProject(supabase, projectId);
  if (project && project.status !== "active") throw new ProjectQueryError("The project isn't open", project.status);
}

export type DetailsState = {
  saved?: boolean;
  error?: string;
  fieldErrors?: NewProjectFieldErrors;
  values?: { name: string; className: string; dueDate: string };
};

export async function saveDetailsAction(_previous: DetailsState, formData: FormData): Promise<DetailsState> {
  const projectId = field(formData, "projectId");
  await requireUser(settingsPath(projectId));
  if (!isUuid(projectId)) redirect("/projects");

  const values = {
    name: field(formData, "name"),
    className: field(formData, "className"),
    dueDate: field(formData, "dueDate"),
  };
  const result = validateNewProject(values);
  if (!result.ok) return { fieldErrors: result.errors, values };

  try {
    const supabase = await createSupabaseServerClient();
    await mustBeOpen(supabase, projectId);
    await updateProjectDetails(supabase, projectId, result.value);
  } catch (error) {
    return { error: failedMessage(failure(error)) ?? undefined, values };
  }

  revalidatePath("/projects", "layout");
  return { saved: true, values };
}

// The next three are plain form posts, so they work without scripts. They come
// back to the settings page, which says how it went.

export async function removePersonAction(formData: FormData): Promise<void> {
  await runAndReload(formData, "removed", async (supabase, projectId, viewerId) => {
    const userId = field(formData, "userId");
    // Leaving has its own button, with its own checks.
    if (!isUuid(userId) || userId === viewerId) throw new ProjectQueryError("removePerson: not possible", NOTHING_CHANGED);
    await removeFromProject(supabase, projectId, userId);
  });
}

export async function allowBackInAction(formData: FormData): Promise<void> {
  await runAndReload(formData, "allowed_back", async (supabase, projectId) => {
    const userId = field(formData, "userId");
    if (!isUuid(userId)) throw new ProjectQueryError("allowBackIn: not possible", NOTHING_CHANGED);
    await allowBackIn(supabase, projectId, userId);
  });
}

export async function newInviteCodeAction(formData: FormData): Promise<void> {
  await runAndReload(formData, "new_code", async (supabase, projectId) => {
    await mustBeOpen(supabase, projectId);
    await replaceInviteCode(supabase, projectId);
  });
}

async function runAndReload(
  formData: FormData,
  done: DoneKey,
  change: (supabase: SupabaseClient, projectId: string, viewerId: string) => Promise<void>,
): Promise<void> {
  const projectId = field(formData, "projectId");
  const user = await requireUser(settingsPath(projectId));
  if (!isUuid(projectId)) redirect("/projects");

  let result = `done=${done}`;
  try {
    await change(await createSupabaseServerClient(), projectId, user.id);
  } catch (error) {
    result = `error=${failure(error)}`;
  }

  revalidatePath("/projects", "layout");
  redirect(`${settingsPath(projectId)}?${result}`);
}

export async function leaveProjectAction(formData: FormData): Promise<void> {
  const projectId = field(formData, "projectId");
  const user = await requireUser(settingsPath(projectId));
  if (!isUuid(projectId)) redirect("/projects");

  let failed: FailedKey | null = null;
  try {
    const supabase = await createSupabaseServerClient();
    if (await isLastPerson(supabase, projectId, user.id)) failed = "last_person";
    else await removeFromProject(supabase, projectId, user.id);
  } catch (error) {
    failed = failure(error);
  }

  revalidatePath("/projects", "layout");
  redirect(failed ? `${settingsPath(projectId)}?error=${failed}` : "/projects?done=left");
}

export type DeleteProjectState = { error?: string };

export async function deleteProjectAction(_previous: DeleteProjectState, formData: FormData): Promise<DeleteProjectState> {
  const projectId = field(formData, "projectId");
  const user = await requireUser(settingsPath(projectId));
  if (!isUuid(projectId)) redirect("/projects");
  if (!isDeleteConfirmed(formData.get("confirm"))) return { error: "Type DELETE in the box first. Nothing was deleted." };

  try {
    const supabase = await createSupabaseServerClient();
    const project = await findProject(supabase, projectId);

    // No project means it was already deleted, maybe in another tab.
    if (project) {
      const isStarter = startedProject(project, user.id);
      if (!isStarter && !(await isLastPerson(supabase, projectId, user.id))) {
        return { error: "Only the person who started the project can delete it." };
      }

      for (const fileId of await listProjectFileIds(projectId)) await removeStoredFile(fileId);

      // The database lets the person who started it delete it themselves. The
      // last person left in a project needs the server to do it for them.
      if (isStarter) await deleteProject(supabase, projectId);
      else await deleteProjects([projectId]);
    }
  } catch (error) {
    failure(error);
    return { error: "Something went wrong on our side and the project is still here. Please try again." };
  }

  revalidatePath("/projects", "layout");
  redirect("/projects?done=deleted");
}
