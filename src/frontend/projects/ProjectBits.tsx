import type { ProjectStatus } from "@/middle/projects/types";
import { percentDone } from "@/middle/projects/progress";

const STATUS_LABEL: Record<ProjectStatus, string> = {
  active: "Active",
  submitted: "Submitted",
  archived: "Archived",
};

export function StatusBadge({ status }: { status: ProjectStatus }) {
  return (
    <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium">
      {STATUS_LABEL[status]}
    </span>
  );
}

export function ProgressBar({ done, total, className = "" }: { done: number; total: number; className?: string }) {
  const percent = percentDone({ done, total });
  const label = total === 0 ? "No tasks yet" : `${done} of ${total} tasks done`;

  return (
    <div className={className}>
      <div className="flex justify-between text-xs text-muted">
        <span>{label}</span>
        {total > 0 && <span>{percent}%</span>}
      </div>
      <div
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-accent-soft"
        role="progressbar"
        aria-label="Tasks done"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
