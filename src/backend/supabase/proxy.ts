import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { MissingEnvError, publicSupabaseEnv } from "../env";
import { SESSION_COOKIE } from "./sessionCookie";

// Runs before every page. Asking Supabase for the user refreshes an expiring
// session and writes the new cookies onto both the request (so the page sees
// them) and the response (so the browser keeps them).
export async function refreshSupabaseSession(request: NextRequest): Promise<NextResponse> {
  let env;
  try {
    env = publicSupabaseEnv();
  } catch (error) {
    if (error instanceof MissingEnvError) return NextResponse.next({ request });
    throw error;
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(env.url, env.publishableKey, {
    cookieOptions: SESSION_COOKIE,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        // Cache-control headers stop a CDN from caching a response that sets auth cookies.
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });

  // Don't put code between createServerClient and getUser: the refresh must
  // happen before anything reads the session.
  await supabase.auth.getUser();

  return response;
}
