import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { listProjectPeople } from "@/backend/account/queries";
import { listLinkedFiles } from "@/backend/files/queries";
import { findProject } from "@/backend/projects/queries";
import { listRemovedPeople } from "@/backend/projects/settings";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { soloProjects } from "@/middle/account/deletion";
import { requireUser } from "@/middle/auth/session";
import { isUuid } from "../validation";
import { buildSettings, startedProject, type ProjectSettings } from "./buildSettings";

export function settingsPath(projectId: string): string {
  return `/projects/${projectId}/settings`;
}

// Null means "not found or not yours"; the page shows the same 404 for both.
export async function loadProjectSettings(projectId: string): Promise<ProjectSettings | null> {
  const user = await requireUser(settingsPath(projectId));
  if (!isUuid(projectId)) return null;

  const supabase = await createSupabaseServerClient();
  const [project, files, viewerIsLast] = await Promise.all([
    findProject(supabase, projectId),
    listLinkedFiles(supabase, projectId),
    isLastPerson(supabase, projectId, user.id),
  ]);
  if (!project) return null;

  const removed = startedProject(project, user.id) ? await listRemovedPeople(projectId) : [];
  return buildSettings({ project, files, removed, viewerId: user.id, viewerIsLast });
}

export async function isLastPerson(supabase: SupabaseClient, projectId: string, userId: string): Promise<boolean> {
  return soloProjects(await listProjectPeople(supabase), userId).some((project) => project.id === projectId);
}
