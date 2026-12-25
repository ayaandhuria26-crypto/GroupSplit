"use server";

import { addDaysOff, listDaysOff, removeDayOff } from "@/backend/daysOff/queries";
import { ProjectQueryError } from "@/backend/projects/queries";
import { changeProject, field, typedText } from "@/middle/projects/change";
import { isUuid } from "@/middle/projects/validation";
import { daysAway, LONG_REASON, ON_THE_LIST, REASON_MAX } from "./rules";

export type DaysOffState = { ok: boolean; message: string; at: number };

export async function addDaysOffAction(_previous: DaysOffState | null, formData: FormData): Promise<DaysOffState> {
  const error = await changeProject(formData, async ({ supabase, project, userId }) => {
    const days = daysAway(field(formData, "first"), field(formData, "last"));
    if (typeof days === "string") return days;
    const reason = typedText(formData, "reason") || null;
    if (reason && reason.length > REASON_MAX) return LONG_REASON;

    const known = (await listDaysOff(supabase, project.id)).filter((dayOff) => dayOff.userId === userId);
    const isNew = days.filter((day) => !known.some((dayOff) => dayOff.day === day));
    if (isNew.length === 0) return ON_THE_LIST;
    try {
      await addDaysOff(supabase, { projectId: project.id, userId, days: isNew, reason });
    } catch (problem) {
      // Pressed twice, or saved in another tab at the same moment.
      if (problem instanceof ProjectQueryError && problem.code === "23505") return ON_THE_LIST;
      throw problem;
    }
    return null;
  });
  return { ok: !error, message: error ?? "Saved. You won’t get reminders then.", at: Date.now() };
}

export async function removeDayOffAction(_previous: DaysOffState | null, formData: FormData): Promise<DaysOffState> {
  const dayOffId = field(formData, "dayOffId");
  const error = await changeProject(formData, async ({ supabase, project }) => {
    // The database only lets people remove their own, until the teacher confirms them.
    if (isUuid(dayOffId)) await removeDayOff(supabase, project.id, dayOffId);
    return null;
  });
  return { ok: !error, message: error ?? "Removed.", at: Date.now() };
}
