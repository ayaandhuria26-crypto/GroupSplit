import { dueCountdown, type DueTone } from "./dueCountdown";
import { formatDueDate } from "./formatDate";

const TONE_CLASSES: Record<DueTone, string> = {
  overdue: "bg-[#c0261c] text-white",
  today: "bg-[#ffb52e] text-ink",
  soon: "bg-[#ffb52e] text-ink",
  later: "bg-foreground/10 text-foreground",
};

// Short countdown ("Due in 5 days"), with the exact date on hover for clarity.
export function DueBadge({ dueDate }: { dueDate: string }) {
  const { text, tone } = dueCountdown(dueDate);

  return (
    <span
      className={`inline-block shrink-0 rounded-md px-2 py-1 text-xs font-semibold whitespace-nowrap ${TONE_CLASSES[tone]}`}
      title={formatDueDate(dueDate)}
    >
      {text}
    </span>
  );
}
