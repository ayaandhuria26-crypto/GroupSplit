"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  deleteLinkedFile,
  findLinkedFile,
  findProjectAccess,
  hasTrackedHistory,
  insertLinkedFile,
  FilesQueryError,
} from "@/backend/files/queries";
import { GoogleNotConnectedError, GoogleReconnectRequiredError, getFreshAccessToken } from "@/backend/google/accessToken";
import { DriveApiError, getDriveFileInfo } from "@/backend/google/driveFiles";
import { pickerConfig } from "@/backend/google/pickerConfig";
import { createSupabaseAdminClient } from "@/backend/supabase/admin";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { requireUser } from "@/middle/auth/session";
import { isUuid } from "@/middle/projects/validation";
import {
  canUnlink,
  checkLinkable,
  isValidDriveFileId,
  linkFailureMessage,
  type LinkFailure,
  type UnlinkFailure,
} from "./rules";
import { filesPath } from "./service";

export type PickerSession =
  | { ok: true; accessToken: string; apiKey: string; appId: string }
  | { ok: false; reason: LinkFailure; message: string };

export type LinkResult = { ok: true; title: string } | { ok: false; reason: LinkFailure; message: string };

function failure(reason: LinkFailure): { ok: false; reason: LinkFailure; message: string } {
  return { ok: false, reason, message: linkFailureMessage(reason) };
}

async function requireMember(projectId: string) {
  const user = await requireUser(filesPath(projectId));
  if (!isUuid(projectId)) return null;

  const supabase = await createSupabaseServerClient();
  const access = await findProjectAccess(supabase, projectId, user.id);
  if (!access?.isMember) return null;
  return { user, access };
}

function googleFailure(error: unknown): LinkFailure | null {
  if (error instanceof GoogleNotConnectedError) return "not_connected";
  if (error instanceof GoogleReconnectRequiredError) return "reconnect";
  if (error instanceof DriveApiError) {
    if (error.status === 401) return "reconnect";
    if (error.status === 404 || error.status === 403) return "not_found";
  }
  return null;
}

// Hands the Picker a short-lived access token. The refresh token never leaves
// the server, and the token only goes to the signed-in member who owns it.
export async function startPickerSession(projectId: string): Promise<PickerSession> {
  const member = await requireMember(projectId);
  if (!member) return failure("not_member");

  try {
    const { accessToken } = await getFreshAccessToken(member.user.id);
    const { apiKey, appId } = pickerConfig();
    return { ok: true, accessToken, apiKey, appId };
  } catch (error) {
    const reason = googleFailure(error);
    if (reason) return failure(reason);
    console.error("Picker session failed:", error instanceof Error ? error.message : "unknown error");
    return failure("unavailable");
  }
}

export async function linkPickedFile(projectId: string, fileId: unknown): Promise<LinkResult> {
  const member = await requireMember(projectId);
  if (!member) return failure("not_member");
  if (!isValidDriveFileId(fileId)) return failure("invalid_file");

  let file;
  try {
    const { accessToken } = await getFreshAccessToken(member.user.id);
    file = await getDriveFileInfo(accessToken, fileId);
  } catch (error) {
    const reason = googleFailure(error);
    if (reason) return failure(reason);
    console.error("Drive file check failed:", error instanceof Error ? error.message : "unknown error");
    return failure("unavailable");
  }

  const refusal = checkLinkable(file);
  if (refusal) return failure(refusal);

  try {
    await insertLinkedFile(createSupabaseAdminClient(), {
      projectId,
      externalId: file.id,
      title: file.name,
      mimeType: file.mimeType,
      linkedBy: member.user.id,
    });
  } catch (error) {
    if (error instanceof FilesQueryError && error.code === "23505") return failure("already_linked");
    console.error(error instanceof Error ? error.message : "Linking failed");
    return failure("unavailable");
  }

  revalidatePath(filesPath(projectId));
  return { ok: true, title: file.name };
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
  if (!member) redirect("/projects");

  const outcome = await tryUnlink(member.user.id, member.access.isCreator, projectId, linkId);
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
