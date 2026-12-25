import Link from "next/link";
import { saveTaskAction } from "@/middle/tasks/actions";
import { boardHref } from "@/middle/tasks/board";
import type { BoardFilter, TaskEditor } from "@/middle/tasks/types";
import { ProjectShell } from "@/frontend/projects/ProjectShell";
import { Notice } from "@/frontend/shared/Notice";
import { primaryButton, sectionHeading } from "@/frontend/shared/styles";
import { TaskForm } from "./TaskForm";

export function TaskFormPage({ editor, filter }: { editor: TaskEditor; filter: BoardFilter }) {
  const { project, task, problem } = editor;
  const backHref = boardHref(project.id, filter, task?.id);

  return (
    <ProjectShell id={project.id} name={project.name} current="tasks" narrow>
      <h2 className={sectionHeading}>{task ? "Edit task" : "Add a task"}</h2>
      {problem ? (
        <div className="mt-6 grid justify-items-start gap-5">
          <Notice tone="info">{problem}</Notice>
          <Link href={backHref} transitionTypes={["back"]} className={primaryButton}>
            Back to the board
          </Link>
        </div>
      ) : (
        <TaskForm
          action={saveTaskAction}
          projectId={project.id}
          members={project.members}
          task={task}
          filter={filter}
          backHref={backHref}
        />
      )}
    </ProjectShell>
  );
}
