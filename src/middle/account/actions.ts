"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { updateProfileName } from "@/backend/account/queries";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { requireUser } from "@/middle/auth/session";
import { DRIVE_SKIPPED_COOKIE, isSessionCookie } from "@/middle/auth/signIn";
import { deleteAccount } from "./deleteAccount";
import { DELETION_FAILED, isDeleteConfirmed } from "./deletion";
import { cleanName } from "./name";

export type SaveNameState = { saved?: boolean; error?: string; name?: string };

export async function saveNameAction(_previous: SaveNameState, formData: FormData): Promise<SaveNameState> {
  const user = await requireUser("/settings");

  const typed = formData.get("name");
  const typedText = typeof typed === "string" ? typed : "";
  const result = cleanName(typedText);
  if (!result.ok) return { error: result.error, name: typedText };

  try {
    await updateProfileName(await createSupabaseServerClient(), user.id, result.name);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return { error: "Your name wasn’t saved. Please try again in a moment.", name: typedText };
  }

  // The name is at the top of every page, not only this one.
  revalidatePath("/", "layout");
  return { saved: true, name: result.name };
}

// `typo` belongs next to the box, `failure` is about the deletion itself.
export type DeleteAccountState = { typo?: string; failure?: string };

export async function deleteAccountAction(
  _previous: DeleteAccountState,
  formData: FormData,
): Promise<DeleteAccountState> {
  const user = await requireUser("/settings/delete");

  if (!isDeleteConfirmed(formData.get("confirm"))) {
    return { typo: "Type the word DELETE to go ahead. Nothing has been deleted." };
  }

  const failedStep = await deleteAccount(user);
  if (failedStep) {
    // Drive or some projects may be gone already, so both pages need a fresh look.
    revalidatePath("/settings", "layout");
    return { failure: DELETION_FAILED[failedStep] };
  }

  // The same clean-up as signing out, plus the cookie that remembers this
  // account's choice to skip connecting Drive.
  const cookieStore = await cookies();
  for (const { name } of cookieStore.getAll()) {
    if (isSessionCookie(name) || name === DRIVE_SKIPPED_COOKIE) cookieStore.delete(name);
  }
  redirect("/settings/deleted");
}
