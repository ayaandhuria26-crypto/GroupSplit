"use server";

import { revalidatePath } from "next/cache";
import { addMessage, deleteMessage, markSeen } from "@/backend/chat/queries";
import { ProjectQueryError } from "@/backend/projects/queries";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { findTask } from "@/backend/tasks/queries";
import { requireUser } from "@/middle/auth/session";
import { changeProject, field, typedText } from "@/middle/projects/change";
import { isUuid } from "@/middle/projects/validation";
import { notify } from "@/middle/push/notify";
import { firstNameOf } from "@/middle/tasks/names";
import { chatHref } from "./address";
import { EMPTY_MESSAGE, LONG_MESSAGE, MESSAGE_MAX, TASK_GONE } from "./messages";
import { mentionedIn } from "./text";
import { shorten } from "./unread";

export type ChatState = {
  ok: boolean;
  message: string;
  // What was written, when it couldn't be sent.
  body?: string;
  // Makes two answers with the same text different.
  at: number;
};

export async function sendMessageAction(_previous: ChatState | null, formData: FormData): Promise<ChatState> {
  const body = typedText(formData, "body");
  const taskId = field(formData, "taskId") || null;
  const messageId = field(formData, "messageId");

  const error = await changeProject(formData, async ({ supabase, project, userId }) => {
    if (body === "") return EMPTY_MESSAGE;
    if (body.length > MESSAGE_MAX) return LONG_MESSAGE;
    if (taskId && !(isUuid(taskId) && (await findTask(supabase, project.id, taskId)))) return TASK_GONE;
    try {
      const id = isUuid(messageId) ? messageId : undefined;
      await addMessage(supabase, { id, projectId: project.id, taskId, senderId: userId, body });
    } catch (error) {
      // They tried again, and the first time had worked after all.
      if (error instanceof ProjectQueryError && error.code === "23505") return null;
      throw error;
    }
    notify(
      mentionedIn(body, project.members).filter((mentioned) => mentioned !== userId),
      {
        title: `${firstNameOf(project.members, userId)} mentioned you`,
        body: shorten(body),
        url: chatHref(project.id, taskId),
      },
    );
    return null;
  });

  if (error) return { ok: false, message: error, body, at: Date.now() };
  return { ok: true, message: "Sent.", at: Date.now() };
}

export async function deleteMessageAction(_previous: ChatState | null, formData: FormData): Promise<ChatState> {
  const error = await changeProject(formData, async ({ supabase, project }) => {
    const messageId = field(formData, "messageId");
    // One that is gone already, maybe from another tab, needs no message.
    if (isUuid(messageId)) await deleteMessage(supabase, project.id, messageId);
    return null;
  });
  return { ok: !error, message: error ?? "Your message was deleted.", at: Date.now() };
}

// Called by the page itself once someone looks at it. When it doesn't work,
// the messages just stay "new" until the next time.
export async function markSeenAction(projectId: string, newestId: string): Promise<void> {
  await requireUser(`/projects/${projectId}`);
  if (!isUuid(projectId) || !isUuid(newestId)) return;
  try {
    await markSeen(await createSupabaseServerClient(), newestId);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return;
  }
  revalidatePath(`/projects/${projectId}`, "layout");
}
