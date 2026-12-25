import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { isDemoPerson } from "@/backend/files/queries";
import { driveRedirectUri, googleOAuthConfig } from "@/backend/google/config";
import {
  buildDriveConsentUrl,
  DRIVE_FILE_SCOPE,
  exchangeAuthorizationCode,
  GoogleOAuthError,
  revokeToken,
} from "@/backend/google/oauth";
import { deleteGoogleTokens, getGoogleConnection, loadGoogleTokens, saveGoogleTokens } from "@/backend/google/tokenStore";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import type { SessionUser } from "@/middle/auth/session";
import { safeNextPath } from "@/middle/auth/redirects";
import { connectionEndInWords, connectionHealth, connectionsRunOut, type ConnectionHealth } from "./connectionAge";

// Scopes Google may report alongside drive.file. Anything else (full Drive,
// read-only Drive, metadata...) is broader than we ask for and is refused.
const ACCEPTABLE_SCOPES = new Set([
  DRIVE_FILE_SCOPE,
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/userinfo.profile",
]);

export const DRIVE_STATE_COOKIE = "gs_drive_oauth";
export const DRIVE_STATE_MAX_AGE_SECONDS = 10 * 60;
export const DEFAULT_AFTER_CONNECT = "/connectors";

type PendingConnect = { state: string; next: string };

// Everything in the demo is made up, so nobody may connect a real Google Drive there.
export async function isDemoVisitor(userId: string): Promise<boolean> {
  return isDemoPerson(await createSupabaseServerClient(), userId);
}

// Null for a demo visitor.
export async function beginDriveConnect(user: SessionUser, origin: string, next: string | null) {
  if (await isDemoVisitor(user.id)) return null;

  const state = randomBytes(32).toString("base64url");
  const pending: PendingConnect = { state, next: safeNextPath(next, DEFAULT_AFTER_CONNECT) };

  const url = buildDriveConsentUrl({
    config: googleOAuthConfig(),
    redirectUri: driveRedirectUri(origin),
    state,
    loginHint: user.email || undefined,
  });

  return { url, cookieValue: Buffer.from(JSON.stringify(pending)).toString("base64url") };
}

export type DriveConnectResult =
  | { ok: true; next: string }
  | {
      ok: false;
      reason: "demo" | "denied" | "bad_state" | "missing_scope" | "too_broad" | "exchange_failed";
      next: string;
    };

export async function finishDriveConnect(options: {
  user: SessionUser;
  origin: string;
  code: string | null;
  state: string | null;
  googleError: string | null;
  cookieValue: string | undefined;
}): Promise<DriveConnectResult> {
  const pending = readPending(options.cookieValue);
  const next = pending?.next ?? DEFAULT_AFTER_CONNECT;

  if (await isDemoVisitor(options.user.id)) return { ok: false, reason: "demo", next };
  if (!pending || !options.state || !sameSecret(pending.state, options.state)) {
    return { ok: false, reason: "bad_state", next };
  }
  if (options.googleError || !options.code) return { ok: false, reason: "denied", next };

  let grant;
  try {
    grant = await exchangeAuthorizationCode({
      config: googleOAuthConfig(),
      redirectUri: driveRedirectUri(options.origin),
      code: options.code,
    });
  } catch (error) {
    if (error instanceof GoogleOAuthError) return { ok: false, reason: "exchange_failed", next };
    throw error;
  }

  const scopeProblem = checkScopes(grant.scopes);
  if (scopeProblem) {
    // Don't keep a grant we didn't ask for (or one missing the scope we need).
    await revokeToken(grant.refreshToken ?? grant.accessToken).catch(() => undefined);
    return { ok: false, reason: scopeProblem, next };
  }

  await saveGoogleTokens(options.user.id, grant);
  return { ok: true, next };
}

export function checkScopes(scopes: string[]): "missing_scope" | "too_broad" | null {
  if (!scopes.includes(DRIVE_FILE_SCOPE)) return "missing_scope";
  if (scopes.some((scope) => !ACCEPTABLE_SCOPES.has(scope))) return "too_broad";
  return null;
}

export type DriveStatus = { connected: false } | { connected: true; connectedAt: Date; tokenExpiresAt: Date | null };

export async function getDriveStatus(userId: string): Promise<DriveStatus> {
  const connection = await getGoogleConnection(userId);
  if (!connection) return { connected: false };
  return { connected: true, connectedAt: connection.connectedAt, tokenExpiresAt: connection.tokenExpiresAt };
}

// `end` fits after "Works until", for example "Wednesday, Dec 30". Null when it doesn't run out.
export type DriveView =
  | { connected: false }
  | { connected: true; connectedAt: Date; health: ConnectionHealth; end: string | null };

export async function loadDriveView(userId: string): Promise<DriveView> {
  const status = await getDriveStatus(userId);
  if (!status.connected) return { connected: false };

  const { connectedAt } = status;
  return {
    connected: true,
    connectedAt,
    health: connectionHealth(connectedAt),
    end: connectionsRunOut() ? connectionEndInWords(connectedAt) : null,
  };
}

export async function hasDriveConnection(userId: string): Promise<boolean> {
  return (await getGoogleConnection(userId)) !== null;
}

// Revoke at Google first so the grant really ends, then forget the tokens.
// If Google can't be reached we still delete our copy.
export async function disconnectDrive(userId: string): Promise<void> {
  const tokens = await loadGoogleTokens(userId).catch(() => null);
  const token = tokens?.refreshToken ?? tokens?.accessToken;
  if (token) await revokeToken(token).catch(() => undefined);
  await deleteGoogleTokens(userId);
}

function readPending(cookieValue: string | undefined): PendingConnect | null {
  if (!cookieValue) return null;
  try {
    const parsed = JSON.parse(Buffer.from(cookieValue, "base64url").toString("utf8")) as Partial<PendingConnect>;
    if (typeof parsed.state !== "string" || typeof parsed.next !== "string") return null;
    return { state: parsed.state, next: safeNextPath(parsed.next, DEFAULT_AFTER_CONNECT) };
  } catch {
    return null;
  }
}

function sameSecret(expected: string, actual: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  return a.length === b.length && timingSafeEqual(a, b);
}
