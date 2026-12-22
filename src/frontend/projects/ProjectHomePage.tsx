import Link from "next/link";
import type { ReactNode } from "react";
import type { ProjectHome, ProjectMember, TaskCounts } from "@/middle/projects/types";
import { AppShell } from "@/frontend/shared/AppShell";
import { DueBadge } from "@/frontend/shared/DueBadge";
import { CopyButton } from "./CopyButton";
import { ProgressBar, StatusBadge } from "./ProjectBits";

export function ProjectHomePage({ project }: { project: ProjectHome }) {
  const base = `/projects/${project.id}`;

  return (
    <AppShell>
      <Link href="/projects" className="text-sm text-muted hover:text-foreground">
        &larr; All projects
      </Link>

      <header className="mt-3">
        <div className="flex flex-wrap items-center gap-2">
          {project.status === "active"
            ? project.dueDate && <DueBadge dueDate={project.dueDate} />
            : <StatusBadge status={project.status} />}
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight break-words">{project.name}</h1>
        {project.className && <p className="mt-1 text-muted">{project.className}</p>}
      </header>

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <TasksCard href={`${base}/tasks`} counts={project.taskCounts} />
        <SectionCard
          href={`${base}/files`}
          title="Files"
          description={filesDescription(project.linkedFileCount)}
        />
        <SectionCard title="Chat" description="Messages and task threads for your group." comingSoon />
        <SectionCard title="Report" description="Who did what, confirmed by the whole group." comingSoon />
      </div>

      {project.status === "active" ? (
        <InviteSection code={project.inviteCode} link={project.inviteLink} />
      ) : (
        <p className="mt-10 rounded-xl border border-border bg-surface p-5 text-sm text-muted">
          This project is {project.status}, so it no longer accepts new members.
        </p>
      )}

      <section className="mt-10" aria-labelledby="members-heading">
        <h2 id="members-heading" className="text-lg font-semibold">
          Group members
        </h2>
        <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-surface">
          {project.members.map((member) => (
            <MemberRow key={member.id} member={member} isViewer={member.userId === project.viewerId} />
          ))}
        </ul>
      </section>
    </AppShell>
  );
}

function filesDescription(count: number): string {
  if (count === 0) return "No files linked yet. Link your group's Google Docs.";
  return `${count} linked ${count === 1 ? "file" : "files"}`;
}

const cardClasses = "flex h-full flex-col rounded-xl border border-border bg-surface p-5";
const linkCardClasses = `${cardClasses} transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-accent`;

function TasksCard({ href, counts }: { href: string; counts: TaskCounts }) {
  const parts = [`${counts.todo} to do`, `${counts.doing} doing`, `${counts.done} done`];

  return (
    <Link href={href} className={linkCardClasses}>
      <CardTitle>Tasks</CardTitle>
      <p className="mt-1 text-sm text-muted">{counts.total === 0 ? "No tasks yet. Split up the work." : parts.join(" · ")}</p>
      {counts.awaitingMyAgreement > 0 && (
        <p className="mt-3 text-sm font-medium text-accent">
          {counts.awaitingMyAgreement} waiting for your agreement
        </p>
      )}
      <ProgressBar done={counts.done} total={counts.total} className="mt-auto pt-4" />
    </Link>
  );
}

function SectionCard(props: { title: string; description: string; href?: string; comingSoon?: boolean }) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <CardTitle>{props.title}</CardTitle>
        {props.comingSoon && (
          <span className="rounded-full border border-border px-2 py-0.5 text-xs font-medium text-muted">Coming soon</span>
        )}
      </div>
      <p className="mt-1 text-sm text-muted">{props.description}</p>
    </>
  );

  if (props.href && !props.comingSoon) {
    return (
      <Link href={props.href} className={linkCardClasses}>
        {body}
      </Link>
    );
  }
  return <div className={`${cardClasses} opacity-75`}>{body}</div>;
}

function CardTitle({ children }: { children: ReactNode }) {
  return <h2 className="font-semibold">{children}</h2>;
}

function InviteSection({ code, link }: { code: string; link: string }) {
  return (
    <section className="mt-10 rounded-xl border border-border bg-surface p-5" aria-labelledby="invite-heading">
      <h2 id="invite-heading" className="font-semibold">
        Invite your group
      </h2>
      <p className="mt-1 text-sm text-muted">Send them the link, or have them enter the code on the Join page.</p>

      <div className="mt-4 grid gap-3">
        <div className="flex items-center justify-between gap-3 rounded-lg bg-accent-soft px-4 py-3">
          <span className="font-mono text-xl font-semibold tracking-widest" aria-label={`Invite code ${code}`}>
            {code}
          </span>
          <CopyButton value={code} label="Copy code" />
        </div>
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-3">
          <span className="min-w-0 truncate font-mono text-sm select-all" title={link}>
            {link}
          </span>
          <CopyButton value={link} label="Copy link" />
        </div>
      </div>
    </section>
  );
}

function MemberRow({ member, isViewer }: { member: ProjectMember; isViewer: boolean }) {
  const joined = member.joinedAt !== null;
  const displayName = member.name ?? member.invitedEmail ?? "Unknown member";

  return (
    <li className="flex items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="truncate font-medium">
          {displayName}
          {isViewer && <span className="font-normal text-muted"> (you)</span>}
        </p>
        {!joined && <p className="text-sm text-muted">Invited, not joined yet</p>}
      </div>
      {member.role === "creator" && (
        <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium">Creator</span>
      )}
    </li>
  );
}
