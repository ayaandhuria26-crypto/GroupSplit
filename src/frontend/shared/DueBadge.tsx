import { dueCountdown, type DueTone } from "./dueCountdown";
import { formatDueDate } from "./formatDate";

const TONE_CLASSES: Record<DueTone, string> = {
  overdue: "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-200",
  today: "bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-100",
  soon: "bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-100",
  later: "bg-accent-soft text-foreground",
};

// Short countdown ("Due in 5 days"), with the exact date on hover for clarity.
export function DueBadge({ dueDate, compact = false }: { dueDate: string; compact?: boolean }) {
  const { text, tone } = dueCountdown(dueDate);
  const size = compact ? "px-2 py-0.5 text-xs" : "px-2.5 py-0.5 text-xs";

  return (
    <span
      className={`shrink-0 rounded-full font-medium whitespace-nowrap ${size} ${TONE_CLASSES[tone]}`}
      title={formatDueDate(dueDate)}
    >
      {text}
    </span>
  );
}
