import type { ProjectStatus } from "@/backend/projects/queries";

// What to say when a project isn't open any more. A group can take back one that
// is turned in, but not one that is archived.

export type ClosedStatus = Exclude<ProjectStatus, "active">;

export const TAKE_BACK = "Your group can take it back for 30 days, on the Submit page.";

export function closedProjectMessage(status: ClosedStatus, what: "tasks" | "details"): string {
  if (status === "archived") return `This project is archived, so its ${what} can’t be changed.`;
  return `This project is turned in, so its ${what} can’t be changed. ${TAKE_BACK}`;
}
