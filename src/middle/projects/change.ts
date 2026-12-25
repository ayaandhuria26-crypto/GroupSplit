import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { ProjectQueryError } from "@/backend/projects/queries";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { findTaskProject, type TaskProject } from "@/backend/tasks/queries";
import { requireUser } from "@/middle/auth/session";
import { friendlyInputError, NOT_FOUND, TURNED_IN } from "@/middle/report/input/messages";
import { isUuid } from "./validation";

export type ProjectChange = { supabase: SupabaseClient; project: TaskProject; userId: string };

export function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

// What someone typed. A form sends line breaks as two characters, and people
// count them as one.
export function typedText(formData: FormData, name: string): string {
  return field(formData, name).replaceAll("\r\n", "\n").trim();
}

// The forms for chat, reminders, check-ins and uploads come through here. It
// checks who is asking and that the project is still open, and gives back what
// went wrong, or null.
export async function changeProject(
  formData: FormData,
  change: (context: ProjectChange) => Promise<string | null>,
): Promise<string | null> {
  const projectId = field(formData, "projectId");
  const user = await requireUser(`/projects/${projectId}`);
  if (!isUuid(projectId)) return NOT_FOUND;

  let problem: string | null;
  try {
    const supabase = await createSupabaseServerClient();
    const project = await findTaskProject(supabase, projectId);

    if (!project?.members.some(({ userId }) => userId === user.id)) problem = NOT_FOUND;
    // A new page would come without the form, so what somebody typed would be lost.
    else if (project.status !== "active") return TURNED_IN;
    else problem = await change({ supabase, project, userId: user.id });
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    problem = friendlyInputError(error instanceof ProjectQueryError ? error.code : undefined);
  }

  revalidatePath(`/projects/${projectId}`, "layout");
  return problem;
}
