import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { listFileTracking } from "@/backend/files/queries";
import { listTaskChanges } from "@/backend/projects/overview";
import { findProject } from "@/backend/projects/queries";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { requireUser } from "@/middle/auth/session";
import { buildInviteLink } from "./invite";
import { buildOverview, type ProjectOverview } from "./overview/buildOverview";
import { isUuid } from "./validation";

export type ProjectHome = ProjectOverview & { inviteLink: string };

// Null means "not found or not yours"; the page shows the same 404 for both
// so nobody can probe which project ids exist.
// cache() lets the page and its browser-tab title share one load.
export const loadProjectHome = cache(async (projectId: string): Promise<ProjectHome | null> => {
  const user = await requireUser(`/projects/${projectId}`);
  if (!isUuid(projectId)) return null;

  const supabase = await createSupabaseServerClient();
  const [project, tracking, changes] = await Promise.all([
    findProject(supabase, projectId),
    orNull("File tracking", listFileTracking(supabase, projectId)),
    orNull("Task changes", listTaskChanges(supabase, projectId)),
  ]);
  if (!project) return null;

  return {
    ...buildOverview({ project, tracking, changes, viewerId: user.id, now: new Date() }),
    inviteLink: buildInviteLink(await requestOrigin(), project.inviteCode),
  };
});

// For the parts the page can do without: if one fails, the rest still shows.
function orNull<T>(what: string, query: Promise<T>): Promise<T | null> {
  return query.catch((error) => {
    console.error(`${what} could not be loaded:`, error instanceof Error ? error.message : error);
    return null;
  });
}

// The address of this site, for links that people send to each other.
export async function requestOrigin(): Promise<string> {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "localhost:3000";
  const forwardedProto = headerList.get("x-forwarded-proto");
  const proto = forwardedProto ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto.split(",")[0].trim()}://${host.split(",")[0].trim()}`;
}
