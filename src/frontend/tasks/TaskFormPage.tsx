import Link from "next/link";
import type { TaskEditor } from "@/middle/tasks/types";
import { AppShell } from "@/frontend/shared/AppShell";
import { TaskForm } from "./TaskForm";

export function TaskFormPage({ editor }: { editor: TaskEditor }) {
  const { project, task } = editor;

  return (
    <AppShell>
      <Link href={`/projects/${project.id}/tasks`} className="text-sm text-muted hover:text-foreground">
        &larr; Tasks for {project.name}
      </Link>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">{task ? "Edit task" : "Add a task"}</h1>
      <TaskForm projectId={project.id} members={project.members} task={task} />
    </AppShell>
  );
}
