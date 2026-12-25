import "server-only";
import type { GoogleOAuthConfig } from "./config";

// Google's OAuth 2.0 endpoints. Both flows run from our own server, so Google's
// screens name GroupSplit's address rather than Supabase's:
// - sign-in asks for name and email and yields an ID token for Supabase Auth;
// - the Drive connection adds only the drive.file permission.

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const REQUEST_TIMEOUT_MS = 10_000;

export const SIGN_IN_SCOPES = "openid email profile";
export const DRIVE_FILE_SCOPE = "https://www.googleapis.com/auth/drive.file";

export class GoogleOAuthError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly googleError?: string,
  ) {
    super(message);
    this.name = "GoogleOAuthError";
  }
}

export type GoogleTokenGrant = {
  accessToken: string;
  refreshToken: string | null;
  scopes: string[];
  expiresAt: Date;
};

type TokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope?: string;
  id_token?: string;
};

// `nonce` is the SHA-256 of a secret kept in a cookie. Google copies it into
// the ID token, and Supabase checks it against the secret, so a stolen token
// can't be replayed into another browser's session.
export function buildSignInConsentUrl(options: {
  config: GoogleOAuthConfig;
  redirectUri: string;
  state: string;
  nonce: string;
}): string {
  const params = new URLSearchParams({
    client_id: options.config.clientId,
    redirect_uri: options.redirectUri,
    response_type: "code",
    scope: SIGN_IN_SCOPES,
    prompt: "select_account",
    include_granted_scopes: "false",
    state: options.state,
    nonce: options.nonce,
  });

  return `${AUTH_URL}?${params}`;
}

// Sign-in only needs the ID token; the access token is discarded.
export async function exchangeCodeForIdToken(options: {
  config: GoogleOAuthConfig;
  redirectUri: string;
  code: string;
}): Promise<string> {
  const data = await postToTokenEndpoint({
    code: options.code,
    client_id: options.config.clientId,
    client_secret: options.config.clientSecret,
    redirect_uri: options.redirectUri,
    grant_type: "authorization_code",
  });

  if (!data.id_token) throw new GoogleOAuthError("Google returned no ID token", 502);
  return data.id_token;
}

// Who the token is about. It came straight from Google, so it can be read before
// Supabase checks its signature.
export function emailInIdToken(idToken: string): string | null {
  const payload = Buffer.from(idToken.split(".")[1], "base64url").toString("utf8");
  const { email, email_verified: isVerified } = JSON.parse(payload) as { email?: string; email_verified?: boolean };
  return email && isVerified ? email : null;
}

export function buildDriveConsentUrl(options: {
  config: GoogleOAuthConfig;
  redirectUri: string;
  state: string;
  loginHint?: string;
}): string {
  const params = new URLSearchParams({
    client_id: options.config.clientId,
    redirect_uri: options.redirectUri,
    response_type: "code",
    scope: DRIVE_FILE_SCOPE,
    access_type: "offline",
    // Google only returns a refresh token when the consent screen is shown.
    prompt: "consent",
    // Don't fold in scopes granted elsewhere; we want exactly drive.file.
    include_granted_scopes: "false",
    state: options.state,
  });
  if (options.loginHint) params.set("login_hint", options.loginHint);

  return `${AUTH_URL}?${params}`;
}

export async function exchangeAuthorizationCode(options: {
  config: GoogleOAuthConfig;
  redirectUri: string;
  code: string;
}): Promise<GoogleTokenGrant> {
  const data = await postToTokenEndpoint({
    code: options.code,
    client_id: options.config.clientId,
    client_secret: options.config.clientSecret,
    redirect_uri: options.redirectUri,
    grant_type: "authorization_code",
  });
  return toGrant(data, null);
}

export async function refreshAccessToken(config: GoogleOAuthConfig, refreshToken: string): Promise<GoogleTokenGrant> {
  const data = await postToTokenEndpoint({
    refresh_token: refreshToken,
    client_id: config.clientId,
    client_secret: config.clientSecret,
    grant_type: "refresh_token",
  });
  return toGrant(data, refreshToken);
}

// Revoking either token ends the whole grant at Google.
export async function revokeToken(token: string): Promise<void> {
  const response = await fetch(REVOKE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  // 400 invalid_token means it was already revoked or expired: nothing left to do.
  if (!response.ok && response.status !== 400) {
    throw new GoogleOAuthError(`Token revoke failed (${response.status})`, response.status);
  }
}

function toGrant(data: TokenResponse, fallbackRefreshToken: string | null): GoogleTokenGrant {
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? fallbackRefreshToken,
    scopes: data.scope ? data.scope.split(" ").filter(Boolean) : [],
    expiresAt: new Date(Date.now() + data.expires_in * 1000),
  };
}

async function postToTokenEndpoint(params: Record<string, string>): Promise<TokenResponse> {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    const googleError = await readGoogleError(response);
    throw new GoogleOAuthError(`Token request failed (${response.status})`, response.status, googleError);
  }
  return (await response.json()) as TokenResponse;
}

// Only the error code is kept; Google's error bodies never contain tokens,
// but we still avoid carrying the raw body around.
async function readGoogleError(response: Response): Promise<string | undefined> {
  try {
    const body = (await response.json()) as { error?: unknown };
    return typeof body.error === "string" ? body.error : undefined;
  } catch {
    return undefined;
  }
}
