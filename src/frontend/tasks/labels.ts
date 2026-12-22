import type { SizeSource, TaskSize, TaskStatus } from "@/middle/tasks/types";

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To do",
  doing: "Doing",
  done: "Done",
};

export const SIZE_LABELS: Record<TaskSize, string> = {
  S: "Small · 1 point",
  M: "Medium · 2 points",
  L: "Large · 3 points",
};

export const SIZE_SOURCE_LABELS: Record<SizeSource, string> = {
  rubric: "Size from rubric",
  ai: "Size suggested by AI",
  teacher: "Size set by teacher",
  group_agreed: "Size agreed by group",
};
