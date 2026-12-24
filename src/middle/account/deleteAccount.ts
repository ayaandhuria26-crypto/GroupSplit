import "server-only";
import { deleteAuthUser, deleteProjects, forgetEditorEmail, listStoredFileIds } from "@/backend/account/deletion";
import { TokenDecryptError } from "@/backend/crypto/tokenCipher";
import { revokeToken } from "@/backend/google/oauth";
import { deleteGoogleTokens, loadGoogleTokens } from "@/backend/google/tokenStore";
import { listProjectFileIds } from "@/backend/projects/settings";
import { removeStoredFile } from "@/backend/storage/files";
import type { SessionUser } from "@/middle/auth/session";
import type { DeletionStep } from "./deletion";
import { loadSoloProjects } from "./service";

// Runs the steps in order and stops at the first one that fails. Returns that
// step, or null when the account is gone.
//
// The account itself goes last. Until then the person can still sign in and try
// again, and a step whose work is already done simply does nothing.
export async function deleteAccount(user: SessionUser): Promise<DeletionStep | null> {
  const steps: { name: DeletionStep; run: () => Promise<void> }[] = [
    { name: "drive", run: () => removeDriveAccess(user.id) },
    { name: "files", run: () => removeStoredFiles(user) },
    { name: "projects", run: () => removeSoloProjects(user) },
    { name: "edits", run: () => forgetEditorEmail(user.email) },
    { name: "account", run: () => deleteAuthUser(user.id) },
  ];

  for (const step of steps) {
    try {
      await step.run();
    } catch (error) {
      console.error(`Deleting an account stopped at "${step.name}":`, error instanceof Error ? error.message : error);
      return step.name;
    }
  }
  return null;
}

// Stricter than the Disconnect button, which carries on when Google can't be
// reached. Someone whose account is gone couldn't come back and try again.
async function removeDriveAccess(userId: string): Promise<void> {
  const tokens = await loadGoogleTokens(userId).catch((error: unknown) => {
    // Saved with an old encryption key, so nobody can use it, not even to cancel it.
    if (error instanceof TokenDecryptError) return null;
    throw error;
  });

  const token = tokens?.refreshToken ?? tokens?.accessToken;
  if (token) await revokeToken(token);
  await deleteGoogleTokens(userId);
}

async function removeStoredFiles(user: SessionUser): Promise<void> {
  for (const fileId of await listStoredFileIds(user.id)) await removeStoredFile(fileId);
}

async function removeSoloProjects(user: SessionUser): Promise<void> {
  const projects = await loadSoloProjects(user);
  // The PDFs of a project that was turned in belong to the project, not to a person.
  const files = await Promise.all(projects.map((project) => listProjectFileIds(project.id)));
  for (const fileId of files.flat()) await removeStoredFile(fileId);
  await deleteProjects(projects.map((project) => project.id));
}
