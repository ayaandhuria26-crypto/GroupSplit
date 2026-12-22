"use client";

import { deleteTaskAction } from "@/middle/tasks/actions";

export function DeleteTaskButton({ projectId, taskId, title }: { projectId: string; taskId: string; title: string }) {
  return (
    <form
      action={deleteTaskAction}
      onSubmit={(event) => {
        if (!window.confirm(`Delete "${title}"? This can't be undone.`)) event.preventDefault();
      }}
    >
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="taskId" value={taskId} />
      <button type="submit" className="text-sm font-medium text-red-700 hover:underline dark:text-red-400">
        Delete
      </button>
    </form>
  );
}
