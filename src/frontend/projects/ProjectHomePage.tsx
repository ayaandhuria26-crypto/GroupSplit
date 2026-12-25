import type { ProjectHome } from "@/middle/projects/types";
import { CheckInForm } from "@/frontend/checkins/CheckInForm";
import { CheckInList } from "@/frontend/checkins/CheckInList";
import { Reminders } from "@/frontend/nudges/Reminders";
import { personClass } from "@/frontend/shared/people";
import { textLink } from "@/frontend/shared/styles";
import { InviteSection } from "./InviteSection";
import { AskGroup } from "./overview/AskGroup";
import { Attention } from "./overview/Attention";
import { GroupPoints } from "./overview/GroupPoints";
import { LinkedFiles } from "./overview/LinkedFiles";
import { NextTasks } from "./overview/NextTasks";
import { ProjectState } from "./overview/ProjectState";
import { SetupSteps } from "./overview/SetupSteps";
import { TaskChanges } from "./overview/TaskChanges";
import { ProjectShell } from "./ProjectShell";

export function ProjectHomePage({ project }: { project: ProjectHome }) {
  const base = `/projects/${project.id}`;
  const active = project.status === "active";
  const { people, attention, counts, files } = project;

  const joined = people.filter((person) => person.standing === "joined");
  const settingUp = active && (joined.length < 2 || counts.total === 0 || files.length === 0);
  const everyoneIsIn = joined.length > 1 && people.every((person) => person.standing !== "invited");
  const colorOf = (userId: string | null) => personClass(joined.findIndex((person) => person.userId === userId));

  return (
    <ProjectShell id={project.id} name={project.name} current="overview">
      <ProjectState project={project} />

      {/* On a phone the three parts stack: what to do, who does what, and the rest.
          On a wide screen the second one is the column on the right. */}
      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] lg:items-start">
        <div className="grid grid-cols-1 gap-12 empty:hidden">
          {active && <Reminders reminders={project.reminders} />}
          {settingUp && (
            <SetupSteps base={base} memberCount={joined.length} taskCount={counts.total} fileCount={files.length} />
          )}
          {attention.length > 0 && <Attention items={attention} className={settingUp ? "bg-surface" : "bg-highlight"} />}
          {active && <CheckInForm projectId={project.id} isOpen={project.checkIns.isOpen && joined.length > 1} />}
          {active && joined.length > 1 && (
            <AskGroup
              projectId={project.id}
              meetings={project.meetings}
              groupSize={joined.length}
              status={project.statuses.find(({ userId }) => userId === project.viewerId) ?? null}
            />
          )}
          {active && counts.total > 0 && (
            <NextTasks base={base} tasks={project.openTasks} people={people} colorOf={colorOf} />
          )}
        </div>

        <div className="grid grid-cols-1 gap-12 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {active && !everyoneIsIn && (
            <div id="invite" className="scroll-mt-8">
              <InviteSection code={project.inviteCode} link={project.inviteLink} />
            </div>
          )}
          <GroupPoints people={people} statuses={active ? project.statuses : []} colorOf={colorOf} />
          <TaskChanges changes={project.changes} />
          {active && everyoneIsIn && (
            <details id="invite" className="scroll-mt-8">
              <summary className={`${textLink} w-fit py-2.5`}>Invite someone else</summary>
              <div className="mt-3">
                <InviteSection code={project.inviteCode} link={project.inviteLink} />
              </div>
            </details>
          )}
        </div>

        <div className="grid grid-cols-1 gap-12 empty:hidden lg:col-start-1">
          {(files.length > 0 || !active) && <LinkedFiles href={`${base}/files`} project={project} />}
          <CheckInList checkIns={project.checkIns.list} />
        </div>
      </div>
    </ProjectShell>
  );
}
