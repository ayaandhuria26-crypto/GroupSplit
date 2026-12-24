import "server-only";
import { decryptToken, encryptToken } from "../crypto/tokenCipher";
import { createSupabaseAdminClient } from "../supabase/admin";

// connector_accounts has no RLS policies, so only the secret-key client can
// read or write it. Tokens are encrypted before they leave this process.

const PROVIDER = "google";

export type StoredGoogleTokens = {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date;
  scopes: string[];
};

export type GoogleConnection = {
  connectedAt: Date;
  scopes: string[];
  tokenExpiresAt: Date | null;
};

type EncryptedPayload = {
  accessToken: string;
  refreshToken: string | null;
};

export async function saveGoogleTokens(userId: string, tokens: StoredGoogleTokens): Promise<void> {
  // Google only sends a refresh token on full consent; keep the old one otherwise.
  const refreshToken = tokens.refreshToken ?? (await loadGoogleTokens(userId))?.refreshToken ?? null;

  const payload: EncryptedPayload = { accessToken: tokens.accessToken, refreshToken };
  const supabase = createSupabaseAdminClient();

  const { error } = await supabase.from("connector_accounts").upsert(
    {
      user_id: userId,
      provider: PROVIDER,
      encrypted_tokens: encryptToken(JSON.stringify(payload)),
      scopes: tokens.scopes,
      token_expires_at: tokens.expiresAt.toISOString(),
      connected_at: new Date().toISOString(),
    },
    { onConflict: "user_id,provider" },
  );

  if (error) throw new Error(`Could not save Google connection: ${error.message}`);
}

// Stores a renewed access token. Leaves connected_at alone (the reconnect
// reminder counts from it), never recreates a connection the user removed, and
// does nothing if the user reconnected since the tokens were read.
export async function updateGoogleTokens(
  userId: string,
  previousExpiresAt: Date,
  tokens: StoredGoogleTokens,
): Promise<void> {
  const payload: EncryptedPayload = { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
  const { error } = await createSupabaseAdminClient()
    .from("connector_accounts")
    .update({
      encrypted_tokens: encryptToken(JSON.stringify(payload)),
      scopes: tokens.scopes,
      token_expires_at: tokens.expiresAt.toISOString(),
    })
    .eq("user_id", userId)
    .eq("provider", PROVIDER)
    .eq("token_expires_at", previousExpiresAt.toISOString());

  if (error) throw new Error(`Could not update Google connection: ${error.message}`);
}

export async function loadGoogleTokens(userId: string): Promise<StoredGoogleTokens | null> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("connector_accounts")
    .select("encrypted_tokens, scopes, token_expires_at")
    .eq("user_id", userId)
    .eq("provider", PROVIDER)
    .maybeSingle();

  if (error) throw new Error(`Could not load Google connection: ${error.message}`);
  if (!data) return null;

  const payload = JSON.parse(decryptToken(data.encrypted_tokens as string)) as EncryptedPayload;
  return {
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
    scopes: (data.scopes as string[] | null) ?? [],
    expiresAt: new Date((data.token_expires_at as string | null) ?? 0),
  };
}

// Connection details without decrypting anything, for status screens.
export async function getGoogleConnection(userId: string): Promise<GoogleConnection | null> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("connector_accounts")
    .select("connected_at, scopes, token_expires_at")
    .eq("user_id", userId)
    .eq("provider", PROVIDER)
    .maybeSingle();

  if (error) throw new Error(`Could not load Google connection: ${error.message}`);
  if (!data) return null;

  return {
    connectedAt: new Date(data.connected_at as string),
    scopes: (data.scopes as string[] | null) ?? [],
    tokenExpiresAt: data.token_expires_at ? new Date(data.token_expires_at as string) : null,
  };
}

export async function deleteGoogleTokens(userId: string): Promise<void> {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("connector_accounts").delete().eq("user_id", userId).eq("provider", PROVIDER);

  if (error) throw new Error(`Could not remove Google connection: ${error.message}`);
}
