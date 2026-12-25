import "server-only";
import { listOpenNudges } from "@/backend/nudges/queries";
import { findProfileName, listVisibleProjects, type ProjectSummary } from "@/backend/projects/queries";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { requireUser } from "@/middle/auth/session";
import { connectionHealth } from "@/middle/google/connectionAge";
import { getDriveStatus, isDemoVisitor } from "@/middle/google/driveConnection";
import { openReminders, type Reminder } from "@/middle/nudges/view";
import { nextTwoWeeks, soonestFirst, type CalendarDay } from "./calendar";
import { schoolDay } from "./schoolDay";
import { countTasks, firstName, upcomingTasksFor, type TaskCounts, type UpcomingTask } from "./progress";

export type DashboardProject = Omit<ProjectSummary, "tasks"> & { counts: TaskCounts };

export type Dashboard = {
  firstName: string | null;
  isDemo: boolean;
  // Null when there is nothing to say about it; the page then shows no banner.
  drive: "ok" | "expiring" | "expired" | "not_connected" | null;
  projects: DashboardProject[];
  // The viewer's own unfinished tasks, soonest first.
  upcoming: UpcomingTask[];
  calendar: CalendarDay[] | null;
  awaitingMyAgreement: number;
  // What the groups are waiting for this person to answer.
  reminders: Reminder[];
};

export async function loadDashboard(): Promise<Dashboard> {
  const user = await requireUser("/projects");
  const supabase = await createSupabaseServerClient();

  const [visible, name, isDemo, nudges] = await Promise.all([
    listVisibleProjects(supabase),
    findProfileName(supabase, user.id).catch(() => null),
    isDemoVisitor(user.id).catch(() => false),
    listOpenNudges(supabase, user.id).catch(() => []),
  ]);
  // Nobody can connect a real Google Drive in the demo, so it isn't asked for.
  const drive = isDemo ? null : await loadDrive(user.id).catch(() => null);

  // A teacher can also open the projects of their classes. Those have their own page.
  const projects = visible.filter((project) => project.members.some(({ userId }) => userId === user.id));
  const today = schoolDay(new Date());
  const upcoming = upcomingTasksFor(projects, user.id);
  const withCounts = projects.map(({ tasks, ...project }) => ({ ...project, counts: countTasks(tasks, user.id) }));

  return {
    firstName: firstName(name),
    isDemo,
    drive,
    projects: soonestFirst(withCounts, today),
    upcoming,
    calendar: nextTwoWeeks(today, upcoming, projects),
    reminders: openReminders(nudges, user.id),
    awaitingMyAgreement: withCounts
      .filter((project) => project.status === "active")
      .reduce((sum, project) => sum + project.counts.awaitingMyAgreement, 0),
  };
}

async function loadDrive(userId: string): Promise<Dashboard["drive"]> {
  const status = await getDriveStatus(userId);
  return status.connected ? connectionHealth(status.connectedAt) : "not_connected";
}
