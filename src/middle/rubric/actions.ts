"use server";

import { redirect } from "next/navigation";
import { createTasks, type TaskWrite } from "@/backend/tasks/queries";
import { changeProject } from "@/middle/projects/change";
import { boardHref } from "@/middle/tasks/board";
import { leaveSavedNote } from "@/middle/tasks/savedNote";
import { validateTask } from "@/middle/tasks/validation";
import { MOST_TASKS } from "./read";

export type RubricState = { ok: false; message: string; at: number };

// Saves the tasks that the group kept from the list. Nobody has them yet, so
// Auto-split can share them out.
export async function addFoundTasksAction(_previous: RubricState | null, formData: FormData): Promise<RubricState> {
  const titles = formData.getAll("title");
  const details = formData.getAll("details");
  const sizes = formData.getAll("size");
  const projectId = String(formData.get("projectId"));

  const problem = await changeProject(formData, async ({ supabase, project }) => {
    if (titles.length === 0) return "Keep at least one task.";
    if (titles.length > MOST_TASKS) return `Add up to ${MOST_TASKS} tasks at a time.`;

    const tasks: TaskWrite[] = [];
    for (const [index, title] of titles.entries()) {
      const checked = validateTask({ title, description: details[index], size: sizes[index], ownerId: null, dueDate: null }, []);
      if (!checked.ok) return `Task ${index + 1}: ${Object.values(checked.errors)[0]}`;
      tasks.push(checked.value);
    }
    await leaveSavedNote(project.id, await createTasks(supabase, project.id, tasks), "added", tasks.length);
    return null;
  });

  if (problem) return { ok: false, message: problem, at: Date.now() };
  redirect(boardHref(projectId, "everyone"));
}
