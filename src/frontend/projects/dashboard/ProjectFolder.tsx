import Link from "next/link";
import type { DashboardProject } from "@/middle/projects/types";
import { Avatar } from "@/frontend/shared/Avatar";
import { DueBadge } from "@/frontend/shared/DueBadge";
import { ProjectShape, ProjectTitle } from "@/frontend/shared/moves";
import { personClass } from "@/frontend/shared/people";
import { PlaceholderText } from "@/frontend/shared/Placeholder";
import { RememberProjectName } from "@/frontend/shared/rememberedNames";
import { StatusBadge, TaskProgress } from "../ProjectBits";

// While the dashboard loads, a folder can already be there without its numbers.
export type Folder = Omit<DashboardProject, "counts"> & { counts?: DashboardProject["counts"] };

// Drawn as a folder: the class is on the tab, the project on the front. Behind
// the front is a sheet of paper, which shows when the folder opens a little.
export function ProjectFolder({ project }: { project: Folder }) {
  return (
    <Link
      href={`/projects/${project.id}`}
      transitionTypes={["open-project"]}
      className="folder flex h-full flex-col rounded-xl focus-visible:outline-offset-8"
    >
      <RememberProjectName id={project.id} name={project.name} />
      <span className="flex h-9 w-fit max-w-[70%] min-w-28 items-center rounded-t-xl bg-surface px-5 pt-1 text-sm font-semibold text-muted transition-colors folder-open:bg-brand folder-open:text-ink">
        <span className="truncate">{project.className ?? "Project"}</span>
      </span>
      <ProjectShape id={project.id}>
        <span className="folder-body relative flex flex-1 flex-col">
          <span aria-hidden="true" className="absolute inset-0 rounded-xl rounded-tl-none bg-surface folder-open:bg-brand-shade" />
          <span aria-hidden="true" className="folder-paper absolute inset-x-4 top-1 h-16 rounded-md border border-ink/15 bg-white" />
          <span className="folder-front relative flex min-h-52 flex-1 flex-col rounded-xl rounded-tl-none bg-surface p-5 folder-open:rounded-tl-xl folder-open:bg-brand folder-open:text-ink folder-open:[--foreground:#17171a] folder-open:[--muted:#4b4210]">
            <span className="flex items-start justify-between gap-3">
              <ProjectTitle id={project.id}>
                <h3 className="display line-clamp-3 min-w-0 text-2xl break-words">{project.name}</h3>
              </ProjectTitle>
              {project.status === "active" ? (
                project.dueDate && <DueBadge dueDate={project.dueDate} />
              ) : (
                <StatusBadge status={project.status} />
              )}
            </span>
            <GroupInitials members={project.members} />
            <Progress counts={project.counts} isOpen={project.status === "active"} />
          </span>
        </span>
      </ProjectShape>
    </Link>
  );
}

function Progress({ counts, isOpen }: { counts: Folder["counts"]; isOpen: boolean }) {
  const text = "mt-auto flex items-baseline justify-between gap-3 pt-6 text-sm";

  if (!counts) {
    return (
      <>
        <span className={text}>
          <PlaceholderText>3 of 8 tasks done</PlaceholderText>
        </span>
        <span className="mt-2 h-3 rounded bg-foreground/10 motion-safe:animate-pulse" />
      </>
    );
  }
  return (
    <>
      <span className={text}>
        <span className="font-semibold">
          {counts.total === 0 ? "No tasks yet" : `${counts.done} of ${counts.total} tasks done`}
        </span>
        {isOpen && counts.myOpen > 0 && <span className="text-muted">{counts.myOpen} left for you</span>}
      </span>
      <TaskProgress done={counts.done} total={counts.total} className="mt-2" />
    </>
  );
}

const MOST_SHOWN = 6;

function GroupInitials({ members }: { members: DashboardProject["members"] }) {
  const more = members.length - MOST_SHOWN;
  return (
    <span className="mt-4 flex items-center gap-1">
      <span className="sr-only">In the group: {members.map((member) => member.name).join(", ")}.</span>
      {members.slice(0, MOST_SHOWN).map((member, index) => (
        <Avatar key={member.userId} name={member.name} color={personClass(index)} size="sm" />
      ))}
      {more > 0 && (
        <span aria-hidden="true" className="ml-1 text-sm font-semibold text-muted">
          +{more}
        </span>
      )}
    </span>
  );
}
