"use server";

import { insertFeedback } from "@/backend/feedback/queries";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { getSessionUser } from "@/middle/auth/session";
import { typedText } from "@/middle/projects/change";
import { FEEDBACK_MAX } from "./limits";

export type FeedbackState = { sent?: boolean; error?: string; body?: string; page?: string };

export async function sendFeedbackAction(_previous: FeedbackState, formData: FormData): Promise<FeedbackState> {
  const body = typedText(formData, "body");
  const page = typedText(formData, "page").slice(0, 200);
  if (!body) return { error: "Write a few words first.", page };
  if (body.length > FEEDBACK_MAX) {
    return { error: `That’s a bit long. Keep it under ${FEEDBACK_MAX.toLocaleString("en-US")} characters.`, body, page };
  }
  // Going to the sign-in page right away would lose the text.
  if (!(await getSessionUser())) {
    return { error: "You’re signed out. Copy your text, sign in again, and send it then.", body, page };
  }

  try {
    await insertFeedback(await createSupabaseServerClient(), { page: page || null, body });
    return { sent: true };
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return { error: "That didn’t send, but your text is still here. Try again in a moment.", body, page };
  }
}
