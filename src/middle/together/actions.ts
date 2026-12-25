"use server";

import { ProjectQueryError } from "@/backend/projects/queries";
import { addTogetherTags, confirmTogetherTag, removeTogetherTag } from "@/backend/together/queries";
import { changeProject, field } from "@/middle/projects/change";
import { schoolDay } from "@/middle/projects/schoolDay";
import { isUuid } from "@/middle/projects/validation";

export type TogetherState = { ok: boolean; message: string; at: number };

const NO_TEAMMATE = "Choose at least one teammate.";
const BAD_DAY = "Choose the day you worked together. It can’t be in the future.";
const NO_FILE = "Choose the file you worked on.";
const SAID_ALREADY = "You already said that about one of them. Leave out whoever is in the list below.";

export async function sayTogetherAction(_previous: TogetherState | null, formData: FormData): Promise<TogetherState> {
  const fileId = field(formData, "fileId");
  const day = field(formData, "day");
  const chosen = new Set(formData.getAll("teammate"));

  const error = await changeProject(formData, async ({ supabase, project, userId }) => {
    const teammates = project.members.map((member) => member.userId).filter((id) => id !== userId && chosen.has(id));
    if (!isUuid(fileId)) return NO_FILE;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > schoolDay(new Date())) return BAD_DAY;
    if (teammates.length === 0) return NO_TEAMMATE;
    try {
      await addTogetherTags(supabase, { projectId: project.id, fileId, day, taggedBy: userId, teammates });
    } catch (problem) {
      if (problem instanceof ProjectQueryError && problem.code === "23505") return SAID_ALREADY;
      throw problem;
    }
    return null;
  });

  return { ok: !error, message: error ?? "Saved. It counts once they confirm it.", at: Date.now() };
}

export async function answerTogetherAction(_previous: TogetherState | null, formData: FormData): Promise<TogetherState> {
  const tagId = field(formData, "tagId");
  const isYes = field(formData, "answer") === "yes";

  const error = await changeProject(formData, async ({ supabase, project }) => {
    if (!isUuid(tagId)) return null;
    if (isYes) await confirmTogetherTag(supabase, project.id, tagId);
    else await removeTogetherTag(supabase, project.id, tagId);
    return null;
  });

  const done = isYes ? "Confirmed. You now share the credit for that day." : "Removed.";
  return { ok: !error, message: error ?? done, at: Date.now() };
}
