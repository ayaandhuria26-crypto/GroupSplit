"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { deleteLinkedFile, findLinkedFile, findProjectAccess, hasTrackedHistory } from "@/backend/files/queries";
import { pickerConfig } from "@/backend/google/pickerConfig";
import { createSupabaseAdminClient } from "@/backend/supabase/admin";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { requireUser } from "@/middle/auth/session";
import { isUuid } from "@/middle/projects/validation";
import { runSnapshotJob } from "@/middle/snapshots/runner";
import { failure, googleAccess, linkFiles, makeFile, type Failure, type LinkFilesResult, type NewFileResult } from "./linking";
import {
  actionProblemMessage,
  canUnlink,
  checkFileName,
  closedProblem,
  isFileKind,
  pickedFileIds,
  type UnlinkFailure,
} from "./rules";
import { filesPath } from "./service";

export type PickerSession = { ok: true; accessToken: string; apiKey: string; appId: string } | Failure;

// Everything here writes with the secret key, so the database's own rule that a
// project can't change once it is turned in doesn't stop it. This does. It also
// keeps real Google files out of the demo.
async function requireMember(projectId: string) {
  const user = await requireUser(filesPath(projectId));
  if (!isUuid(projectId)) return { problem: "not_member" as const };

  const supabase = await createSupabaseServerClient();
  const access = await findProjectAccess(supabase, projectId, user.id);
  if (!access?.isMember) return { problem: "not_member" as const };
  return { problem: closedProblem(access), user, access };
}

// Hands the Picker a short-lived access token. The refresh token never leaves
// the server, and the token only goes to the signed-in member who owns it.
export async function startPickerSession(projectId: string): Promise<PickerSession> {
  const member = await requireMember(projectId);
  if (member.problem) return failure(member.problem);

  const access = await googleAccess(member.user.id);
  if (!access.ok) return access;
  try {
    return { ...access, ...pickerConfig() };
  } catch (error) {
    console.error("Picker session failed:", error instanceof Error ? error.message : "unknown error");
    return failure("unavailable");
  }
}

export async function linkPickedFiles(projectId: string, fileIds: unknown): Promise<LinkFilesResult> {
  const member = await requireMember(projectId);
  if (member.problem) return failure(member.problem);
  const ids = pickedFileIds(fileIds);
  if (!ids) return failure("invalid_file");

  const result = await linkFiles(projectId, member.user.id, ids);
  if (result.ok) saveFirstCopies(result.files.filter((file) => file.problem === null).length);
  revalidatePath(filesPath(projectId));
  return result;
}

export async function makeLinkedFile(
  projectId: string,
  kind: unknown,
  rawName: unknown,
): Promise<NewFileResult | { outcome: "bad_name"; message: string }> {
  const member = await requireMember(projectId);
  if (member.problem) {
    return { outcome: "not_made", problem: member.problem, message: actionProblemMessage(member.problem) };
  }
  if (!isFileKind(kind)) {
    return { outcome: "not_made", problem: "unavailable", message: actionProblemMessage("unavailable") };
  }
  const checked = checkFileName(rawName);
  if (!checked.ok) return { outcome: "bad_name", message: checked.error };

  const result = await makeFile(projectId, member.user.id, kind, checked.name);
  if (result.outcome === "linked") saveFirstCopies(1);
  revalidatePath(filesPath(projectId));
  return result;
}

// Takes the first copies right away, so edits made before the next scheduled
// check are measured against them.
function saveFirstCopies(count: number): void {
  if (count === 0) return;
  after(async () => {
    try {
      await runSnapshotJob(count);
    } catch (error) {
      console.error("First snapshot failed:", error instanceof Error ? error.message : error);
    }
  });
}

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

// Form action: always ends in a redirect back to the files page, with a
// result code the page turns into a message.
export async function unlinkFile(formData: FormData): Promise<void> {
  const projectId = field(formData, "projectId");
  const linkId = field(formData, "linkId");

  const member = await requireMember(projectId);
  if (member.problem === "not_member") redirect("/projects");

  const outcome = member.problem ?? (await tryUnlink(member.user.id, member.access.isCreator, projectId, linkId));
  revalidatePath(filesPath(projectId));
  redirect(`${filesPath(projectId)}?${outcome === "ok" ? "unlinked=1" : `unlink_error=${outcome}`}`);
}

async function tryUnlink(
  viewerId: string,
  isCreator: boolean,
  projectId: string,
  linkId: string,
): Promise<"ok" | UnlinkFailure> {
  if (!isUuid(linkId)) return "not_found";

  try {
    const admin = createSupabaseAdminClient();
    const link = await findLinkedFile(admin, projectId, linkId);
    if (!link) return "not_found";
    if (!canUnlink({ viewerId, linkedBy: link.linkedBy, isCreator })) return "not_allowed";
    if (await hasTrackedHistory(admin, linkId)) return "has_history";

    await deleteLinkedFile(admin, projectId, linkId);
    return "ok";
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Unlinking failed");
    return "unavailable";
  }
}
