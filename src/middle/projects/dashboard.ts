import "server-only";
import { findProfileName, listVisibleProjects, type ProjectSummary } from "@/backend/projects/queries";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { requireUser } from "@/middle/auth/session";
import { connectionHealth } from "@/middle/google/connectionAge";
import { getDriveStatus } from "@/middle/google/driveConnection";
import { nextTwoWeeks, soonestFirst, type CalendarDay } from "./calendar";
import { schoolDay } from "./schoolDay";
import { countTasks, firstName, upcomingTasksFor, type TaskCounts, type UpcomingTask } from "./progress";

export type DashboardProject = Omit<ProjectSummary, "tasks"> & { counts: TaskCounts };

export type Dashboard = {
  firstName: string | null;
  // Null when the status couldn't be checked; the page then shows no banner.
  drive: "ok" | "expiring" | "expired" | "not_connected" | null;
  projects: DashboardProject[];
  // The viewer's own unfinished tasks, soonest first.
  upcoming: UpcomingTask[];
  calendar: CalendarDay[] | null;
  awaitingMyAgreement: number;
};

export async function loadDashboard(): Promise<Dashboard> {
  const user = await requireUser("/projects");
  const supabase = await createSupabaseServerClient();

  const [projects, name, drive] = await Promise.all([
    listVisibleProjects(supabase),
    findProfileName(supabase, user.id).catch(() => null),
    getDriveStatus(user.id).then(
      (status) => (status.connected ? connectionHealth(status.connectedAt) : ("not_connected" as const)),
      () => null,
    ),
  ]);

  const today = schoolDay(new Date());
  const upcoming = upcomingTasksFor(projects, user.id);
  const withCounts = projects.map(({ tasks, ...project }) => ({ ...project, counts: countTasks(tasks, user.id) }));

  return {
    firstName: firstName(name),
    drive,
    projects: soonestFirst(withCounts, today),
    upcoming,
    calendar: nextTwoWeeks(today, upcoming, projects),
    awaitingMyAgreement: withCounts
      .filter((project) => project.status === "active")
      .reduce((sum, project) => sum + project.counts.awaitingMyAgreement, 0),
  };
}
