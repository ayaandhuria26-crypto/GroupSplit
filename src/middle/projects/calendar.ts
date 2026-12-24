import type { ProjectStatus } from "@/backend/projects/queries";

const DAYS = 14;

// What is due on one day. Dates are calendar dates ("2027-02-21").
export type CalendarDay = { date: string; tasks: string[]; projects: string[] };

type DueProject = { name: string; status: ProjectStatus; dueDate: string | null };

// Today and the 13 days after it. Null when nothing is due in that time.
export function nextTwoWeeks(
  today: string,
  myTasks: readonly { title: string; dueDate: string | null }[],
  projects: readonly DueProject[],
): CalendarDay[] | null {
  const days = Array.from({ length: DAYS }, (_, index) => {
    const date = addDays(today, index);
    return {
      date,
      tasks: myTasks.filter((task) => task.dueDate === date).map((task) => task.title),
      projects: projects
        .filter((project) => project.status === "active" && project.dueDate === date)
        .map((project) => project.name),
    };
  });
  return days.some((day) => day.tasks.length > 0 || day.projects.length > 0) ? days : null;
}

// Soonest due date first, then projects without one. Projects past their date
// come after those, and handed-in ones last. Otherwise the order stays the same.
export function soonestFirst<Project extends DueProject>(projects: readonly Project[], today: string): Project[] {
  return [...projects].sort((a, b) => {
    const rank = rankOf(a, today) - rankOf(b, today);
    if (rank !== 0 || a.dueDate === b.dueDate) return rank;
    // Among the past ones, the most recent is the likeliest to matter.
    const soonest = (a.dueDate ?? "") < (b.dueDate ?? "") ? -1 : 1;
    return rankOf(a, today) === PAST ? -soonest : soonest;
  });
}

const PAST = 2;

function rankOf({ status, dueDate }: DueProject, today: string): number {
  if (status !== "active") return 3;
  if (dueDate === null) return 1;
  return dueDate < today ? PAST : 0;
}

function addDays(date: string, days: number): string {
  const moment = new Date(date);
  moment.setUTCDate(moment.getUTCDate() + days);
  return moment.toISOString().slice(0, 10);
}
