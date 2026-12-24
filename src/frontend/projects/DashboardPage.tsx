import Link from "next/link";
import type { ReactNode } from "react";
import type { Dashboard } from "@/middle/projects/types";
import { AppShell, PageTitle } from "@/frontend/shared/AppShell";
import { GoogleDriveIcon } from "@/frontend/shared/brandIcons";
import { dueCountdown } from "@/frontend/shared/dueCountdown";
import { Notice } from "@/frontend/shared/Notice";
import { sectionHeading, textLink } from "@/frontend/shared/styles";
import { ComingUp } from "./dashboard/ComingUp";
import { DashboardActions } from "./dashboard/DashboardActions";
import { FirstProject } from "./dashboard/FirstProject";
import { RememberDashboard } from "./dashboard/LastDashboard";
import { ProjectFolder } from "./dashboard/ProjectFolder";

export function DashboardPage({ dashboard, done }: { dashboard: Dashboard; done: string | null }) {
  const { projects, drive } = dashboard;
  const isNew = projects.length === 0;
  const hasOpenProject = projects.some((project) => project.status === "active");
  const title = dashboard.firstName ? `Hi, ${dashboard.firstName}` : "Your projects";
  const lead = whatsNext(dashboard);

  return (
    <AppShell
      band={
        <PageTitle
          title={title}
          lead={<span className="line-clamp-3">{lead}</span>}
          actions={!isNew && <DashboardActions />}
        />
      }
    >
      <RememberDashboard title={title} lead={lead} folders={projects}>
        {done && <Notice tone="success">{done}</Notice>}
        {hasOpenProject && drive !== null && drive !== "ok" && <DriveBanner state={drive} />}
        {dashboard.awaitingMyAgreement > 0 && <AgreementBanner dashboard={dashboard} />}
      </RememberDashboard>

      {isNew ? (
        <FirstProject />
      ) : (
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
          <section aria-labelledby="projects-heading">
            <h2 id="projects-heading" className={sectionHeading}>
              Projects
            </h2>
            <ul className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
              {projects.map((project) => (
                <li key={project.id}>
                  <ProjectFolder project={project} />
                </li>
              ))}
            </ul>
          </section>

          <ComingUp tasks={dashboard.upcoming} calendar={dashboard.calendar} />
        </div>
      )}
    </AppShell>
  );
}

// The one thing worth knowing first.
function whatsNext({ projects, upcoming }: Dashboard): string {
  if (projects.length === 0) return "Everything here starts with a project.";

  const [next] = upcoming;
  if (next?.dueDate) return `“${next.title}” is ${dueCountdown(next.dueDate).text.toLowerCase()}.`;
  if (upcoming.length === 0) return "You have no open tasks.";
  return upcoming.length === 1 ? "You have 1 open task." : `You have ${upcoming.length} open tasks.`;
}

const DRIVE_BANNERS = {
  not_connected: {
    title: "Google Drive isn’t connected.",
    body: "Connect it so the docs you link can count toward your work.",
    action: "Connect Drive",
  },
  expiring: {
    title: "Your Google Drive connection runs out soon.",
    body: "Reconnect so the files you linked stay tracked.",
    action: "Reconnect Drive",
  },
  expired: {
    title: "Your Google Drive connection has probably run out.",
    body: "Files you linked may not be tracked until you reconnect.",
    action: "Reconnect Drive",
  },
};

function DriveBanner({ state }: { state: keyof typeof DRIVE_BANNERS }) {
  const { title, body, action } = DRIVE_BANNERS[state];
  return (
    <Banner icon={<GoogleDriveIcon className="h-8 w-8 shrink-0" />}>
      <p>
        <span className="font-bold">{title}</span> {body}
      </p>
      <Link href="/connectors" className={bannerLink}>
        {action}
      </Link>
    </Banner>
  );
}

function AgreementBanner({ dashboard }: { dashboard: Dashboard }) {
  const count = dashboard.awaitingMyAgreement;
  const waiting = dashboard.projects.filter((project) => project.status === "active" && project.counts.awaitingMyAgreement > 0);

  return (
    <Banner>
      <p>
        <span className="font-bold">
          {count} {count === 1 ? "task needs" : "tasks need"} your agreement.
        </span>{" "}
        The split counts once the whole group agrees.
      </p>
      <span className="flex min-w-0 flex-wrap gap-x-5">
        {waiting.map((project) => (
          <Link
            key={project.id}
            href={`/projects/${project.id}/tasks?show=agree`}
            transitionTypes={["open-project"]}
            className={bannerLink}
          >
            <span className="truncate">{project.name}</span>
          </Link>
        ))}
      </span>
    </Banner>
  );
}

const bannerLink = `${textLink} inline-flex min-h-11 max-w-full shrink-0 items-center`;

function Banner({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-4 rounded-xl bg-highlight px-5 py-3">
      {icon}
      <div className="flex min-w-0 flex-1 flex-col gap-x-6 sm:flex-row sm:items-center sm:justify-between">{children}</div>
    </div>
  );
}
