import type { SettingsPerson } from "@/middle/projects/settings/buildSettings";

// What changes in the project when someone goes, said to them or about them.
export function goodbyeEffects(
  { openTasks, trackedFiles }: Pick<SettingsPerson, "openTasks" | "trackedFiles">,
  who: "you" | "they",
): string[] {
  const your = who === "you" ? "Your" : "Their";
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
