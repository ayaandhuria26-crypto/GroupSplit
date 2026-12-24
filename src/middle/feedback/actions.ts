"use server";

import { insertFeedback } from "@/backend/feedback/queries";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { requireUser } from "@/middle/auth/session";
import { FEEDBACK_MAX } from "./limits";

export type FeedbackState = { sent?: boolean; error?: string; body?: string; page?: string };

export async function sendFeedbackAction(_previous: FeedbackState, formData: FormData): Promise<FeedbackState> {
  await requireUser("/feedback");

  const body = String(formData.get("body") ?? "").trim();
  const page = String(formData.get("page") ?? "").trim().slice(0, 200);
  if (!body) return { error: "Write a few words first.", page };
  if (body.length > FEEDBACK_MAX) {
    return { error: `That's a bit long. Keep it under ${FEEDBACK_MAX} characters.`, body, page };
  }

  try {
    await insertFeedback(await createSupabaseServerClient(), { page: page || null, body });
    return { sent: true };
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return { error: "That didn't send, but your text is still here. Try again in a moment.", body, page };
  }
}
