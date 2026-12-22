import "server-only";
import { headers } from "next/headers";
import { cache } from "react";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import {
  findProfileName,
  findProject,
  listVisibleProjects,
  type ProjectDetail,
  type ProjectSummary,
} from "@/backend/projects/queries";
import { getSessionUser, requireUser } from "@/middle/auth/session";
import { getDriveStatus } from "@/middle/google/driveConnection";
import { buildInviteLink } from "./invite";
import { countTasks, firstName, upcomingTasksFor, type TaskCounts, type UpcomingTask } from "./progress";
import { isUuid } from "./validation";

const UPCOMING_LIMIT = 5;

export type ShellViewer = { name: string };

// The top bar shows on every signed-in page; cache() keeps it to one lookup
// per request even when several components ask.
export const loadShellViewer = cache(async (): Promise<ShellViewer | null> => {
  const user = await getSessionUser();
  if (!user) return null;

  const supabase = await createSupabaseServerClient();
  const name = await findProfileName(supabase, user.id).catch(() => null);
  return { name: name ?? user.email };
});

export type DashboardProject = Omit<ProjectSummary, "tasks"> & { counts: TaskCounts };

export type Dashboard = {
  firstName: string | null;
  // Null when the status couldn't be checked; the page then shows no banner.
  driveConnected: boolean | null;
  projects: DashboardProject[];
  upcoming: UpcomingTask[];
  awaitingMyAgreement: number;
};

export async function loadDashboard(): Promise<Dashboard> {
  const user = await requireUser("/projects");
  const supabase = await createSupabaseServerClient();

  const [projects, name, driveConnected] = await Promise.all([
    listVisibleProjects(supabase),
    findProfileName(supabase, user.id).catch(() => null),
    getDriveStatus(user.id).then(
      (status) => status.connected,
      () => null,
    ),
  ]);

  const withCounts = projects.map(({ tasks, ...project }) => ({ ...project, counts: countTasks(tasks, user.id) }));

  return {
    firstName: firstName(name),
    driveConnected,
    projects: withCounts,
    upcoming: upcomingTasksFor(projects, user.id, UPCOMING_LIMIT),
    awaitingMyAgreement: withCounts.reduce((sum, project) => sum + project.counts.awaitingMyAgreement, 0),
  };
}

export type ProjectHome = Omit<ProjectDetail, "tasks"> & {
  inviteLink: string;
  viewerId: string;
  taskCounts: TaskCounts;
};

// Null means "not found or not yours"; the page shows the same 404 for both
// so nobody can probe which project ids exist.
export async function loadProjectHome(projectId: string): Promise<ProjectHome | null> {
  const user = await requireUser(`/projects/${projectId}`);
  if (!isUuid(projectId)) return null;

  const supabase = await createSupabaseServerClient();
  const project = await findProject(supabase, projectId);
  if (!project) return null;

  const { tasks, ...rest } = project;
  const origin = await requestOrigin();
  return {
    ...rest,
    inviteLink: buildInviteLink(origin, project.inviteCode),
    viewerId: user.id,
    taskCounts: countTasks(tasks, user.id),
  };
}

async function requestOrigin(): Promise<string> {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "localhost:3000";
  const forwardedProto = headerList.get("x-forwarded-proto");
  const proto = forwardedProto ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto.split(",")[0].trim()}://${host.split(",")[0].trim()}`;
}
