import type { ProjectHome } from "@/middle/projects/types";
import { personClass } from "@/frontend/shared/people";
import { textLink } from "@/frontend/shared/styles";
import { InviteSection } from "./InviteSection";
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

      {/* On a phone the two columns stack, so the order here is the order there. */}
      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="grid grid-cols-1 gap-12">
          {settingUp && (
            <SetupSteps base={base} memberCount={joined.length} taskCount={counts.total} fileCount={files.length} />
          )}
          {attention.length > 0 && <Attention items={attention} className={settingUp ? "bg-surface" : "bg-highlight"} />}
          {active && counts.total > 0 && (
            <NextTasks href={`${base}/tasks`} tasks={project.openTasks} people={people} colorOf={colorOf} />
          )}
          {(files.length > 0 || !active) && <LinkedFiles href={`${base}/files`} project={project} />}
        </div>

        <div className="grid grid-cols-1 gap-12">
          {active && !everyoneIsIn && (
            <div id="invite" className="scroll-mt-8">
              <InviteSection code={project.inviteCode} link={project.inviteLink} />
            </div>
          )}
          <GroupPoints people={people} colorOf={colorOf} />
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
      </div>
    </ProjectShell>
  );
}
