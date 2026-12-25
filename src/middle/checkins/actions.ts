"use server";

import { addCheckIn, listCheckIns } from "@/backend/checkins/queries";
import { findProject } from "@/backend/projects/queries";
import { changeProject, typedText } from "@/middle/projects/change";
import { CHECK_IN_MAX, EMPTY_CHECK_IN, LONG_CHECK_IN } from "./messages";
import { mayCheckIn } from "./view";

export type CheckInState = { ok: boolean; message: string; typed?: { did: string; blockers: string }; at: number };

export async function checkInAction(_previous: CheckInState | null, formData: FormData): Promise<CheckInState> {
  const typed = { did: typedText(formData, "did"), blockers: typedText(formData, "blockers") };

  const error = await changeProject(formData, async ({ supabase, project, userId }) => {
    if (typed.did === "") return EMPTY_CHECK_IN;
    if (typed.did.length > CHECK_IN_MAX || typed.blockers.length > CHECK_IN_MAX) return LONG_CHECK_IN;

    const [detail, checkIns] = await Promise.all([findProject(supabase, project.id), listCheckIns(supabase, project.id)]);
    // Sent twice, or from an old page. The first one is saved, and that's enough.
    if (!detail || !mayCheckIn(checkIns, detail, userId, new Date())) return null;

    await addCheckIn(supabase, { projectId: project.id, userId, did: typed.did, blockers: typed.blockers || null });
    return null;
  });

  if (error) return { ok: false, message: error, typed, at: Date.now() };
  return { ok: true, message: "Saved. Your group can read it under Check-ins.", at: Date.now() };
}
