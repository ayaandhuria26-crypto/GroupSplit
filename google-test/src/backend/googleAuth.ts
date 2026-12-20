// Google sign-in (OAuth 2.0): building the consent link, swapping the
// one-time code for tokens, and renewing access with the refresh token.

import type { GoogleConfig } from "../config.ts";
import { GoogleApiError, readBody } from "./googleClient.ts";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

export const DRIVE_FILE_SCOPE = "https://www.googleapis.com/auth/drive.file";
export const FULL_DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";

// Name + email for sign-in, and drive.file: only files the user picks.
const SCOPES = ["openid", "email", "profile", DRIVE_FILE_SCOPE];

export type TokenSet = {
  accessToken: string;
  refreshToken: string | null;
  scopes: string[];
  obtainedAt: string; // ISO timestamp, used to measure the 7-day Testing-mode expiry
};

type TokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope: string;
};

export function buildConsentUrl(google: GoogleConfig, state: string): string {
  const params = new URLSearchParams({
    client_id: google.clientId,
    redirect_uri: google.redirectUri,
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline", // ask for a refresh token
    prompt: "consent", // Google only returns a refresh token when consent is shown
    state, // protects the callback from forged requests
  });
  return `${AUTH_URL}?${params}`;
}

export async function exchangeCodeForTokens(google: GoogleConfig, code: string): Promise<TokenSet> {
  const data = await postToTokenEndpoint({
    code,
    client_id: google.clientId,
    client_secret: google.clientSecret,
    redirect_uri: google.redirectUri,
    grant_type: "authorization_code",
  });

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? null,
    scopes: data.scope.split(" "),
    obtainedAt: new Date().toISOString(),
  };
}

export async function refreshAccessToken(
  google: GoogleConfig,
  refreshToken: string,
): Promise<{ accessToken: string; expiresInSeconds: number }> {
  const data = await postToTokenEndpoint({
    refresh_token: refreshToken,
    client_id: google.clientId,
    client_secret: google.clientSecret,
    grant_type: "refresh_token",
  });
  return { accessToken: data.access_token, expiresInSeconds: data.expires_in };
}

async function postToTokenEndpoint(params: Record<string, string>): Promise<TokenResponse> {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
  });

  if (!response.ok) {
    throw new GoogleApiError(`Token request failed (${response.status})`, response.status, await readBody(response));
  }
  return (await response.json()) as TokenResponse;
}
