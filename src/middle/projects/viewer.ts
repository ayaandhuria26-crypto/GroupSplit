import "server-only";
import { cache } from "react";
import { findProfileName } from "@/backend/projects/queries";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { getSessionUser } from "@/middle/auth/session";

export type ShellViewer = { name: string };

// The top bar shows on every signed-in page; cache() keeps it to one lookup
// per request even when several components ask.
export const loadShellViewer = cache(async (): Promise<ShellViewer | null> => {
  const user = await getSessionUser();
  if (!user) return null;

  const supabase = await createSupabaseServerClient();
  const name = await findProfileName(supabase, user.id).catch(() => null);
  return { name: name ?? user.email };
});
