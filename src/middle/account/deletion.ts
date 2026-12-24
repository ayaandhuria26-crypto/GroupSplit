import type { ProjectPeople } from "@/backend/account/queries";

// The word to type before an account is deleted. Phones change capitals and add
// a space after a word by themselves, so neither of those counts as a mistake.
export function isDeleteConfirmed(typed: unknown): boolean {
  return typeof typed === "string" && typed.trim().toUpperCase() === "DELETE";
}

// Projects nobody could open any more once this person is gone. One in a
// teacher's class isn't on the list, because the teacher can still open it.
export function soloProjects(projects: readonly ProjectPeople[], userId: string): ProjectPeople[] {
  return projects.filter(
    ({ classId, memberIds }) => classId === null && memberIds.length === 1 && memberIds[0] === userId,
  );
}

export type DeletionStep = "drive" | "files" | "projects" | "edits" | "account";

const HALFWAY =
  "GroupSplit is out of your Google Drive, but then something went wrong on our side. Your account is still here.";

// Which step failed decides what is already gone.
export const DELETION_FAILED: Record<DeletionStep, string> = {
  drive: "We couldn’t remove GroupSplit from your Google Drive, so we stopped there. Nothing has been deleted.",
  files: HALFWAY,
  projects: HALFWAY,
  edits: HALFWAY,
  account:
    "Almost done, but the last step failed. GroupSplit is out of your Google Drive and projects only you were in are gone. Your name, email and group projects are still here.",
};
