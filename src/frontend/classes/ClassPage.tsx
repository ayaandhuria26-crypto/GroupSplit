import Link from "next/link";
import { classProjectPath, CLASSES_PATH } from "@/middle/classes/address";
import type { GroupRow } from "@/middle/classes/groups";
import type { ClassPageData } from "@/middle/classes/load";
import { CopyButton } from "@/frontend/projects/CopyButton";
import { TaskProgress } from "@/frontend/projects/ProjectBits";
import { AppShell, PageTitle } from "@/frontend/shared/AppShell";
import { Avatar } from "@/frontend/shared/Avatar";
import { formatDay, formatDueDate } from "@/frontend/shared/formatDate";
import { personClass } from "@/frontend/shared/people";
import { sectionHeading } from "@/frontend/shared/styles";
import { ClassSettings } from "./ClassSettings";

export function ClassPage({ data }: { data: ClassPageData }) {
  const { id, name, code, groups } = data;
  const turnedIn = groups.filter((group) => group.turnedInAt).length;

  return (
    <AppShell
      band={
        <PageTitle
          title={name}
          lead={groups.length === 0 ? "No groups yet." : `${turnedIn} of ${groups.length} ${groups.length === 1 ? "group" : "groups"} turned in.`}
          back={{ href: CLASSES_PATH, label: "All classes" }}
        />
      }
    >
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <section aria-labelledby="groups-heading">
          <h2 id="groups-heading" className={sectionHeading}>
            Groups
          </h2>
          {groups.length === 0 ? (
            <p className="mt-3 max-w-xl text-lg text-muted">
              Give your students the class code. Whoever started a project types it in under Settings, and then the group
              shows up here.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {groups.map((group) => (
                <Group key={group.id} classId={id} group={group} />
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="code-heading" className="rounded-xl bg-surface p-5 max-lg:row-start-1">
          <h2 id="code-heading" className="font-semibold">
            Class code
          </h2>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
            <p className="display text-3xl">{code}</p>
            <CopyButton value={code} label="Copy code" />
          </div>
          {groups.length > 0 && (
            <p className="mt-3 text-sm text-muted">
              For another group: whoever started the project types it in under Settings.
            </p>
          )}
        </section>
      </div>
      <ClassSettings {...data} />
    </AppShell>
  );
}

function Group({ classId, group }: { classId: string; group: GroupRow }) {
  const { id, name, members, done, total, dueDate, turnedInAt, notes } = group;

  return (
    <li>
      <Link href={classProjectPath(classId, id)} transitionTypes={["forward"]} className="group block py-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h3 className="min-w-0 text-xl font-bold break-words group-hover:underline">{name}</h3>
          <p className="text-muted">
            {turnedInAt ? `Turned in ${formatDay(new Date(turnedInAt))}` : dueDate ? `Due ${formatDueDate(dueDate)}` : "No due date"}
          </p>
        </div>
        <ul aria-label="In this group" className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
          {members.map((member, index) => (
            <li key={member.userId} className="flex min-w-0 items-center gap-1.5">
              <Avatar name={member.name} color={personClass(index)} size="sm" />
              <span className="truncate">{member.name}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-center gap-4">
          <TaskProgress done={done} total={total} className="max-w-xs flex-1" />
          <p className="shrink-0 text-sm text-muted">{total === 0 ? "No tasks yet" : `${done} of ${total} tasks done`}</p>
        </div>
        {notes.length > 0 && (
          <p className="mt-3 w-fit rounded-md bg-highlight px-2.5 py-1 text-sm font-semibold">{notes.join(", ")}</p>
        )}
      </Link>
    </li>
  );
}
