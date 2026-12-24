import type { ProjectTask } from "@/backend/projects/queries";

export function task(overrides: Partial<ProjectTask>): ProjectTask {
  return { id: "t", title: "Task", status: "todo", size: "M", ownerId: null, dueDate: null, agreedBy: [], ...overrides };
}
