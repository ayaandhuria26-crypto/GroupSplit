import Link from "next/link";
import type { DashboardProject } from "@/middle/projects/types";
import { Avatar } from "@/frontend/shared/Avatar";
import { DueBadge } from "@/frontend/shared/DueBadge";
import { personClass } from "@/frontend/shared/people";
import { RememberProjectName } from "@/frontend/shared/rememberedNames";
import { StatusBadge, TaskProgress } from "../ProjectBits";

// Drawn as a folder: the class is on the tab, the project on the front.
export function ProjectFolder({ project }: { project: DashboardProject }) {
  const { counts } = project;

  return (
    <Link href={`/projects/${project.id}`} className="group flex h-full flex-col rounded-xl">
      <RememberProjectName id={project.id} name={project.name} />
      <span className="flex h-9 w-fit max-w-[70%] min-w-28 items-center rounded-t-xl bg-surface px-5 pt-1 text-sm font-semibold text-muted transition-colors group-hover:bg-brand group-hover:text-ink">
        <span className="truncate">{project.className ?? "Project"}</span>
      </span>
      <span className="flex min-h-52 flex-1 flex-col rounded-xl rounded-tl-none bg-surface p-5 transition-colors group-hover:bg-brand group-hover:text-ink group-hover:[--foreground:#17171a] group-hover:[--muted:#4b4210]">
        <span className="flex items-start justify-between gap-3">
          <h3 className="display line-clamp-3 min-w-0 text-2xl break-words">{project.name}</h3>
          {project.status === "active" ? (
            project.dueDate && <DueBadge dueDate={project.dueDate} />
          ) : (
            <StatusBadge status={project.status} />
          )}
        </span>
        <GroupInitials members={project.members} />
        <span className="mt-auto flex items-baseline justify-between gap-3 pt-6 text-sm">
          <span className="font-semibold">
            {counts.total === 0 ? "No tasks yet" : `${counts.done} of ${counts.total} tasks done`}
          </span>
          {counts.myOpen > 0 && <span className="text-muted">{counts.myOpen} left for you</span>}
        </span>
        <TaskProgress done={counts.done} total={counts.total} className="mt-2" />
      </span>
    </Link>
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
