import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { MissingEnvError } from "@/backend/env";
import { createSupabaseServerClient } from "@/backend/supabase/server";

export type SessionUser = {
  id: string;
  email: string;
};

// getUser() asks Supabase to verify the session token, unlike getSession(),
// which trusts whatever is in the cookie.
// Before Supabase is configured nobody can be signed in, so a missing key
// means "signed out"; the sign-in page then explains what's missing.
// cache() lets every part of one page share the same answer.
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // Marks the page as per-request even when env is missing at build time;
  // otherwise Next would prerender the signed-out redirect as a static page.
  await connection();

  let supabase;
  try {
    supabase = await createSupabaseServerClient();
  } catch (error) {
    if (error instanceof MissingEnvError) return null;
    throw error;
  }

  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? "" };
});

// For pages that only make sense when signed in. `next` brings the user back
// to where they were after signing in.
export async function requireUser(next?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (user) return user;

  const target = next ? `/signin?next=${encodeURIComponent(next)}` : "/signin";
  redirect(target);
}
