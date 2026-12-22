import "server-only";
import { required } from "../env";

export type GoogleOAuthConfig = {
  clientId: string;
  clientSecret: string;
};

export function googleOAuthConfig(): GoogleOAuthConfig {
  return {
    clientId: required("GOOGLE_CLIENT_ID", process.env.GOOGLE_CLIENT_ID),
    clientSecret: required("GOOGLE_CLIENT_SECRET", process.env.GOOGLE_CLIENT_SECRET),
  };
}

// Both must exactly match an "Authorized redirect URI" on the OAuth client.
export function signInRedirectUri(origin: string): string {
  return process.env.GOOGLE_SIGNIN_REDIRECT_URI?.trim() || `${origin}/auth/callback`;
}

export function driveRedirectUri(origin: string): string {
  return process.env.GOOGLE_DRIVE_REDIRECT_URI?.trim() || `${origin}/api/google/callback`;
}
