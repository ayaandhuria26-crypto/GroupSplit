"use server";

import { clearStatus, listStatuses, saveStatus } from "@/backend/status/queries";
import { chatHref } from "@/middle/chat/address";
import { addDays } from "@/middle/projects/addDays";
import { changeProject, field, typedText } from "@/middle/projects/change";
import { schoolDay } from "@/middle/projects/schoolDay";
import { notify } from "@/middle/push/notify";
import { firstNameOf } from "@/middle/tasks/names";
import { BUSY_DAYS, NOTE_MAX } from "./view";

export type StatusState = { ok: boolean; message: string; typed?: string; at: number };

export async function setStatusAction(_previous: StatusState | null, formData: FormData): Promise<StatusState> {
  const kind = field(formData, "kind");
  const typed = typedText(formData, "note");
  const isStuck = kind === "stuck";

  const error = await changeProject(formData, async ({ supabase, project, userId }) => {
    if (kind !== "stuck" && kind !== "busy") return "Choose if you’re stuck or busy.";
    if (typed.length > NOTE_MAX) return `Keep it under ${NOTE_MAX} characters.`;

    const untilDay = isStuck ? null : addDays(schoolDay(new Date()), BUSY_DAYS);
    const before = (await listStatuses(supabase, project.id)).find((status) => status.userId === userId);
    await saveStatus(supabase, project.id, { userId, kind, note: typed || null, untilDay });
    // Changing the note doesn't send it to everyone again.
    if (isStuck && before?.kind !== "stuck") {
      notify(project.members.filter((member) => member.userId !== userId).map((member) => member.userId), {
        title: `${firstNameOf(project.members, userId)} is stuck`,
        body: typed || "Ask what would help.",
        url: chatHref(project.id),
      });
    }
    return null;
  });

  if (error) return { ok: false, message: error, typed, at: Date.now() };
  return { ok: true, message: isStuck ? "Your group can see that you’re stuck." : "Your group can see that you’re busy.", at: Date.now() };
}

export async function clearStatusAction(_previous: StatusState | null, formData: FormData): Promise<StatusState> {
  const error = await changeProject(formData, async ({ supabase, project, userId }) => {
    await clearStatus(supabase, project.id, userId);
    return null;
  });
  return { ok: !error, message: error ?? "Good. Your group sees nothing next to your name now.", at: Date.now() };
}
