"use server";

import { revalidatePath } from "next/cache";
import { addMessage } from "@/backend/chat/queries";
import { answerNudges } from "@/backend/nudges/queries";
import { changeProject, field } from "@/middle/projects/change";
import { isUuid } from "@/middle/projects/validation";
import { ANSWERS, isAnswer } from "./view";

export type AnswerState = { ok: boolean; message: string; at: number };

// The answer also goes under the task as a comment, so the whole group sees it.
export async function answerReminderAction(_previous: AnswerState | null, formData: FormData): Promise<AnswerState> {
  const taskId = field(formData, "taskId");
  const answer = field(formData, "answer");

  const error = await changeProject(formData, async ({ supabase, project, userId }) => {
    if (!isUuid(taskId) || !isAnswer(answer)) return "That answer didn’t work. Refresh the page and try again.";
    const answered = await answerNudges({ projectId: project.id, taskId, userId });
    // Pressed twice, or already answered in another tab.
    if (answered > 0) await addMessage(supabase, { projectId: project.id, taskId, senderId: userId, body: ANSWERS[answer] });
    return null;
  });

  revalidatePath("/projects");
  return { ok: !error, message: error ?? "Your group can see your answer under the task.", at: Date.now() };
}
