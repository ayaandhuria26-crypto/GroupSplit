import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicSupabaseEnv, required } from "../env";

function supabaseSecretKey(): string {
  return required("SUPABASE_SECRET_KEY", process.env.SUPABASE_SECRET_KEY);
}

// Uses the secret (service-role) key, which BYPASSES row-level security.
// Only middle-layer code may use it, and only after doing its own permission
// checks: tokens, raw snapshots, quota-checked uploads, server-written rows.
export function createSupabaseAdminClient() {
  const { url } = publicSupabaseEnv();

  return createClient(url, supabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
