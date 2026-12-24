import "server-only";
import { googleOAuthConfig } from "./config";
import { GoogleOAuthError, refreshAccessToken } from "./oauth";
import { loadGoogleTokens, updateGoogleTokens } from "./tokenStore";

// Refresh a little before Google's expiry so a token handed to the browser
// doesn't die halfway through a Picker session.
const EXPIRY_MARGIN_MS = 5 * 60 * 1000;

export class GoogleNotConnectedError extends Error {
  constructor() {
    super("Google Drive is not connected");
    this.name = "GoogleNotConnectedError";
  }
}

// The stored grant is gone at Google's end (revoked, expired in Testing mode
// after 7 days, or never had a refresh token). Only reconnecting fixes it.
export class GoogleReconnectRequiredError extends Error {
  constructor(reason: string) {
    super(`Google Drive needs to be reconnected: ${reason}`);
    this.name = "GoogleReconnectRequiredError";
  }
}

export type FreshAccessToken = {
  accessToken: string;
  expiresAt: Date;
};

export async function getFreshAccessToken(userId: string): Promise<FreshAccessToken> {
  const stored = await loadGoogleTokens(userId);
  if (!stored) throw new GoogleNotConnectedError();

  if (stored.expiresAt.getTime() - Date.now() > EXPIRY_MARGIN_MS) {
    return { accessToken: stored.accessToken, expiresAt: stored.expiresAt };
  }

  if (!stored.refreshToken) throw new GoogleReconnectRequiredError("no refresh token stored");

  let grant;
  try {
    grant = await refreshAccessToken(googleOAuthConfig(), stored.refreshToken);
  } catch (error) {
    // invalid_grant: the refresh token was revoked or has expired.
    if (error instanceof GoogleOAuthError && error.status === 400) {
      throw new GoogleReconnectRequiredError(error.googleError ?? "refresh refused");
    }
    throw error;
  }

  await updateGoogleTokens(userId, stored.expiresAt, {
    accessToken: grant.accessToken,
    refreshToken: grant.refreshToken,
    expiresAt: grant.expiresAt,
    // Google omits scopes on some refresh responses; keep what we had.
    scopes: grant.scopes.length > 0 ? grant.scopes : stored.scopes,
  });

  return { accessToken: grant.accessToken, expiresAt: grant.expiresAt };
}
