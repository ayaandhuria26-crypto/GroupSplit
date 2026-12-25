import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { publicSupabaseEnv } from "../env";
import { SESSION_COOKIE } from "./sessionCookie";

// Acts as the signed-in user, so every query goes through row-level security.
export async function createSupabaseServerClient() {
  const { url, publishableKey } = publicSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient(url, publishableKey, {
    cookieOptions: SESSION_COOKIE,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components can't set cookies. The session is refreshed
          // by the request proxy instead, so this is safe to ignore.
        }
      },
    },
  });
}
