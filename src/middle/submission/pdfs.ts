import "server-only";
import { listLeftoverPdfs, removeStoredFile } from "@/backend/storage/files";

// Turning in takes a minute at most, so older ones aren't being used right now.
const LEFTOVER_AFTER_MS = 10 * 60 * 1000;

// The PDFs are stored first, and then the project is closed. When that stops
// halfway, nothing points to them.
export async function removeLeftoverPdfs(now: Date): Promise<void> {
  await removePdfs(await listLeftoverPdfs(new Date(now.getTime() - LEFTOVER_AFTER_MS)));
}

// If one can't be removed right now, removeLeftoverPdfs() finds it later.
export async function removePdfs(storedFileIds: string[]): Promise<void> {
  const results = await Promise.allSettled(storedFileIds.map(removeStoredFile));
  for (const result of results) {
    if (result.status === "rejected") console.error("A PDF could not be removed:", result.reason);
  }
}
