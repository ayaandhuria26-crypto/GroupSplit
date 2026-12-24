import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// The database fills in who sent it. Nobody can read feedback through the site.
export async function insertFeedback(
  supabase: SupabaseClient,
  input: { page: string | null; body: string },
): Promise<void> {
  const { error } = await supabase.from("feedback").insert(input);
  if (error) throw new Error(`insertFeedback: ${error.message}`);
}
