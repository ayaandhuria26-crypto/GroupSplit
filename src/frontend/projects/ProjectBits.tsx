import type { ProjectStatus } from "@/middle/projects/types";
import { percentDone } from "@/middle/projects/progress";

export const STATUS_LABEL: Record<ProjectStatus, string> = {
  active: "Active",
  submitted: "Turned in",
  archived: "Archived",
};

export function StatusBadge({ status }: { status: ProjectStatus }) {
  return (
    <span className="inline-block shrink-0 rounded-md bg-foreground/10 px-2 py-1 text-xs font-semibold">
      {STATUS_LABEL[status]}
    </span>
  );
}

// Past this many tasks the blocks get too thin to count, so it becomes a plain bar.
const MAX_BLOCKS = 24;

// One block per task, filled in as tasks get done.
export function TaskProgress({ done, total, className = "" }: { done: number; total: number; className?: string }) {
  const percent = percentDone({ done, total });

  return (
    <div
      className={`flex h-3 gap-0.5 overflow-hidden rounded ${className}`}
      role="progressbar"
      aria-label="Tasks done"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={total === 0 ? "No tasks yet" : `${done} of ${total} tasks done`}
    >
      {total > 0 && total <= MAX_BLOCKS ? (
        Array.from({ length: total }, (_, index) => (
          <span key={index} className="flex-1 bg-foreground/15">
            {index < done && <span className="split-view block h-full bg-foreground" />}
          </span>
        ))
      ) : (
        <span className="flex-1 bg-foreground/15">
          <span className="split-view block h-full bg-foreground" style={{ width: `${percent}%` }} />
        </span>
      )}
    </div>
  );
}
