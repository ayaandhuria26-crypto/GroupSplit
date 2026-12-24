import "server-only";
import { cookies } from "next/headers";
import { isUuid } from "@/middle/projects/validation";
import type { BoardTask } from "./board";
import { quoted, type TaskResult } from "./results";

// Saving the task form sends people to the board. The server leaves a short
// note in a cookie, so the board can say what was saved. It is gone in seconds.
const COOKIE = "gs_task_saved";
const SECONDS = 5;

export async function leaveSavedNote(projectId: string, taskId: string, how: "added" | "saved"): Promise<void> {
  (await cookies()).set(COOKIE, `${how}:${taskId}`, {
    path: `/projects/${projectId}/tasks`,
    maxAge: SECONDS,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}

export async function readSavedNote(tasks: readonly BoardTask[]): Promise<TaskResult | null> {
  const [how, taskId] = ((await cookies()).get(COOKIE)?.value ?? "").split(":");
  if (!taskId || !isUuid(taskId)) return null;

  const task = tasks.find((entry) => entry.id === taskId);
  if (!task) return null;
  return {
    ok: true,
    message: `${quoted(task.title)} is ${how === "added" ? "added" : "saved"}.`,
    movedTaskId: task.id,
    at: Date.now(),
  };
}
