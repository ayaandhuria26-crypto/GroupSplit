import Link from "next/link";
import type { Dashboard, DashboardProject, UpcomingTask } from "@/middle/projects/types";
import { AppShell } from "@/frontend/shared/AppShell";
import { DueBadge } from "@/frontend/shared/DueBadge";
import { primaryButton, secondaryButton } from "@/frontend/shared/styles";
import { ProgressBar, StatusBadge } from "./ProjectBits";

export function DashboardPage({ dashboard }: { dashboard: Dashboard }) {
  const greeting = dashboard.firstName ? `Hi, ${dashboard.firstName}` : "Your projects";

  return (
    <AppShell>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{greeting}</h1>
          <p className="mt-1 text-muted">{summaryLine(dashboard)}</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Link href="/projects/new" className={primaryButton}>
            New project
          </Link>
          <Link href="/join" className={secondaryButton}>
            Join with a code
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-3">
        {dashboard.driveConnected === false && <DriveBanner />}
        {dashboard.awaitingMyAgreement > 0 && <AgreementBanner count={dashboard.awaitingMyAgreement} />}
      </div>

      {dashboard.projects.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_18rem] lg:items-start">
          <section aria-labelledby="projects-heading">
            <h2 id="projects-heading" className="text-lg font-semibold">
              Projects
            </h2>
            <ul className="mt-3 grid gap-3">
              {dashboard.projects.map((project) => (
                <li key={project.id}>
                  <ProjectCard project={project} />
                </li>
              ))}
            </ul>
          </section>

          <UpcomingSection tasks={dashboard.upcoming} />
        </div>
      )}
    </AppShell>
  );
}

function summaryLine(dashboard: Dashboard): string {
  const active = dashboard.projects.filter((project) => project.status === "active").length;
  const open = dashboard.projects.reduce((sum, project) => sum + project.counts.myOpen, 0);
  if (dashboard.projects.length === 0) return "Start a project or join your group's.";

  const projects = `${active} active ${active === 1 ? "project" : "projects"}`;
  const tasks = open === 0 ? "no open tasks" : `${open} open ${open === 1 ? "task" : "tasks"} for you`;
  return `${projects} · ${tasks}`;
}

function DriveBanner() {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
      <p>
        <span className="font-medium">Google Drive isn&apos;t connected.</span> Connect it so the docs you link can count
        toward your work.
      </p>
      <Link href="/connectors" className="shrink-0 font-medium underline underline-offset-4">
        Connect Drive
      </Link>
    </div>
  );
}

function AgreementBanner({ count }: { count: number }) {
  return (
    <p className="rounded-xl border border-border bg-accent-soft px-4 py-3 text-sm">
      <span className="font-medium">
        {count} {count === 1 ? "task needs" : "tasks need"} your agreement.
      </span>{" "}
      Open a project&apos;s tasks to agree to the split.
    </p>
  );
}

function ProjectCard({ project }: { project: DashboardProject }) {
  const { counts } = project;
  const details = [
    project.className,
    `${project.memberCount} ${project.memberCount === 1 ? "member" : "members"}`,
    counts.myOpen > 0 ? `${counts.myOpen} open for you` : null,
  ].filter(Boolean);

  return (
    <Link
      href={`/projects/${project.id}`}
      className="block rounded-xl border border-border bg-surface p-5 transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-accent"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 font-semibold break-words">{project.name}</h3>
        {project.status === "active" ? (
          project.dueDate && <DueBadge dueDate={project.dueDate} />
        ) : (
          <StatusBadge status={project.status} />
        )}
      </div>
      <p className="mt-1 text-sm text-muted">{details.join(" · ")}</p>
      <ProgressBar done={counts.done} total={counts.total} className="mt-4" />
    </Link>
  );
}

function UpcomingSection({ tasks }: { tasks: UpcomingTask[] }) {
  return (
    <section aria-labelledby="upcoming-heading">
      <h2 id="upcoming-heading" className="text-lg font-semibold">
        Your next tasks
      </h2>
      {tasks.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted">
          Nothing assigned to you right now.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-surface">
          {tasks.map((task) => (
            <li key={task.id}>
              <Link
                href={`/projects/${task.projectId}/tasks`}
                className="block px-4 py-3 transition-colors hover:bg-accent-soft"
              >
                <p className="truncate font-medium">{task.title}</p>
                <div className="mt-1 flex items-center justify-between gap-2 text-sm text-muted">
                  <span className="truncate">{task.projectName}</span>
                  {task.dueDate && <DueBadge dueDate={task.dueDate} compact />}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EmptyState() {
  return (
    <section className="mt-10 rounded-xl border border-dashed border-border bg-surface p-8 text-center">
      <h2 className="text-lg font-semibold">No projects yet</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">
        Start a project and share the invite link with your group, or join one with the code a teammate sent you.
      </p>
    </section>
  );
}
