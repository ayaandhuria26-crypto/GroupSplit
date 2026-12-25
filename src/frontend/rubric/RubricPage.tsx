import Link from "next/link";
import { boardHref } from "@/middle/tasks/board";
import type { TaskEditor } from "@/middle/tasks/types";
import { ProjectShell } from "@/frontend/projects/ProjectShell";
import { Notice } from "@/frontend/shared/Notice";
import { primaryButton } from "@/frontend/shared/styles";
import { RubricForm } from "./RubricForm";

export function RubricPage({ editor: { project, problem } }: { editor: TaskEditor }) {
  return (
    <ProjectShell id={project.id} name={project.name} current="tasks" narrow>
      <h2 className="display text-3xl sm:text-4xl">Tasks from a rubric</h2>
      {problem ? (
        <div className="mt-6 grid justify-items-start gap-5">
          <Notice tone="info">{problem}</Notice>
          <Link href={boardHref(project.id)} transitionTypes={["back"]} className={primaryButton}>
            Back to the board
          </Link>
        </div>
      ) : (
        <RubricForm projectId={project.id} />
      )}
    </ProjectShell>
  );
}
