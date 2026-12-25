import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { publicSupabaseEnv, MissingEnvError } from "@/backend/env";
import { googleOAuthConfig, signInRedirectUri } from "@/backend/google/config";
import { buildSignInConsentUrl, emailInIdToken, exchangeCodeForIdToken, GoogleOAuthError } from "@/backend/google/oauth";
import { getGoogleConnection } from "@/backend/google/tokenStore";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { DEFAULT_AFTER_SIGN_IN, safeNextPath, withNext } from "./redirects";
import { isTester } from "./testers";

// Sign-in asks Google for name and email only. Drive access is a separate,
// optional step (see middle/google/driveConnection.ts).
//
// We talk to Google ourselves and hand the resulting ID token to Supabase,
// instead of letting Supabase run the redirect. That keeps Google's account
// picker saying "continue to <our site>" rather than the Supabase project URL.

export const DRIVE_SKIPPED_COOKIE = "gs_drive_skipped";
export const SIGN_IN_STATE_COOKIE = "gs_signin_oauth";
export const SIGN_IN_STATE_MAX_AGE_SECONDS = 10 * 60;

type PendingSignIn = { state: string; nonce: string; next: string };

export function isAuthConfigured(): boolean {
  try {
    publicSupabaseEnv();
    return true;
  } catch (error) {
    if (error instanceof MissingEnvError) return false;
    throw error;
  }
}

// Returns Google's consent URL plus the cookie that proves, on the way back,
// that this browser started the sign-in.
export function startGoogleSignIn(origin: string, next: string | null) {
  const pending: PendingSignIn = {
    state: randomBytes(32).toString("base64url"),
    nonce: randomBytes(32).toString("base64url"),
    next: safeNextPath(next),
  };

  const url = buildSignInConsentUrl({
    config: googleOAuthConfig(),
    redirectUri: signInRedirectUri(origin),
    state: pending.state,
    nonce: sha256Hex(pending.nonce),
  });

  return { url, cookieValue: Buffer.from(JSON.stringify(pending)).toString("base64url") };
}

// `next` survives a failed try, so an invite link isn't lost.
export type SignInOutcome = { ok: true; redirectTo: string } | { ok: false; reason: string; next: string };

// Finishes sign-in, then decides where to go: first-time users who haven't
// connected Drive (and haven't skipped it) see the onboarding step.
export async function completeGoogleSignIn(options: {
  origin: string;
  code: string | null;
  state: string | null;
  googleError: string | null;
  cookieValue: string | undefined;
  // Whose choice the skip cookie remembers; school computers are shared.
  driveSkippedBy: string | undefined;
}): Promise<SignInOutcome> {
  const pending = readPending(options.cookieValue);
  if (!pending || !options.state || !sameSecret(pending.state, options.state)) {
    return { ok: false, reason: "bad_state", next: pending?.next ?? DEFAULT_AFTER_SIGN_IN };
  }
  if (options.googleError) return { ok: false, reason: "denied", next: pending.next };
  if (!options.code) return { ok: false, reason: "missing_code", next: pending.next };

  let idToken: string;
  try {
    idToken = await exchangeCodeForIdToken({
      config: googleOAuthConfig(),
      redirectUri: signInRedirectUri(options.origin),
      code: options.code,
    });
  } catch (error) {
    if (error instanceof GoogleOAuthError) return { ok: false, reason: "exchange_failed", next: pending.next };
    throw error;
  }
  // Asked before there is an account, so nothing is saved about anybody else.
  if (!isTester(emailInIdToken(idToken))) return { ok: false, reason: "closed", next: pending.next };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: "google",
    token: idToken,
    nonce: pending.nonce,
  });
  if (error || !data.user) return { ok: false, reason: "exchange_failed", next: pending.next };

  if (options.driveSkippedBy === data.user.id) return { ok: true, redirectTo: pending.next };
  // A teacher who opens a group's link has no files to connect.
  if (pending.next.startsWith("/t/")) return { ok: true, redirectTo: pending.next };

  const connection = await getGoogleConnection(data.user.id);
  return { ok: true, redirectTo: connection ? pending.next : withNext("/onboarding", pending.next) };
}

// Supabase's session cookies: "sb-<project>-auth-token", sometimes in parts.
export function isSessionCookie(name: string): boolean {
  return name.startsWith("sb-");
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  // "local" ends the login on this device only. The default signs out every device.
  const { error } = await supabase.auth.signOut({ scope: "local" });
  // The route clears the cookies either way, so this browser is signed out.
  if (error) console.error("Supabase sign-out failed:", error.message);
}

function readPending(cookieValue: string | undefined): PendingSignIn | null {
  if (!cookieValue) return null;
  try {
    const parsed = JSON.parse(Buffer.from(cookieValue, "base64url").toString("utf8")) as Partial<PendingSignIn>;
    if (typeof parsed.state !== "string" || typeof parsed.nonce !== "string" || typeof parsed.next !== "string") {
      return null;
    }
    return { state: parsed.state, nonce: parsed.nonce, next: safeNextPath(parsed.next) };
  } catch {
    return null;
  }
}

function sameSecret(expected: string, actual: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  return a.length === b.length && timingSafeEqual(a, b);
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
