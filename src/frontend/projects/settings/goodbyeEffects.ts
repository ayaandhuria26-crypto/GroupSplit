import type { SettingsPerson } from "@/middle/projects/settings/buildSettings";
import type { ProjectStatus } from "@/middle/projects/types";

// What changes in the project when someone goes, said to them or about them.
export function goodbyeEffects(
  { openTasks, trackedFiles }: Pick<SettingsPerson, "openTasks" | "trackedFiles">,
  who: "you" | "they",
  status: ProjectStatus,
): string[] {
  const your = who === "you" ? "Your" : "Their";
  if (status !== "active") {
    return [`${your} tasks and ${your.toLowerCase()} writing stay in the project’s record and in the report.`];
  }
  const effects: string[] = [];

  if (openTasks > 0) {
    effects.push(
      openTasks === 1
        ? `${your} unfinished task goes back to the group.`
        : `${your} ${openTasks} unfinished tasks go back to the group.`,
    );
  }
  if (trackedFiles > 0) {
    effects.push(
      trackedFiles === 1
        ? `A file ${who} linked stops being tracked until someone else links it again.`
        : `${trackedFiles} files ${who} linked stop being tracked until someone else links them again.`,
    );
  }
  effects.push(`${your} finished tasks and ${who === "you" ? "your" : "their"} writing stay in the project’s record.`);
  return effects;
}

// Whether they can join again later.
export function comingBack(who: "you" | "they", status: ProjectStatus): string {
  if (status === "archived") return `Nobody can join an archived project, so ${who} can’t come back.`;
  if (status === "submitted") {
    return `Nobody can join a project that is turned in, so ${who} can’t come back unless your group takes it back first.`;
  }
  return who === "you"
    ? "You can come back later with the invite code."
    : "They can’t join again until you let them back in.";
}
