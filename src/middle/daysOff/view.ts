import type { DayOff } from "@/backend/daysOff/queries";

export type { DayOff };

export type DayOffView = DayOff & {
  name: string;
  // Their place in the group, which gives them their colour. -1 for someone who left.
  index: number;
};

// Those that wait for the teacher come first.
export function daysOffView(daysOff: readonly DayOff[], members: readonly { userId: string; name: string }[]): DayOffView[] {
  const views = daysOff.map((dayOff) => {
    const index = members.findIndex(({ userId }) => userId === dayOff.userId);
    return { ...dayOff, index, name: members[index]?.name ?? "Former member" };
  });
  return [...views.filter((view) => !view.isConfirmed), ...views.filter((view) => view.isConfirmed)];
}
