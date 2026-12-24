import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Whether this is a made-up project from the demo sign-in. Those have no files at Google.
export async function isDemoProject(supabase: SupabaseClient, projectId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("projects")
    .select("is_demo")
    .eq("id", projectId)
    .single<{ is_demo: boolean }>();

  if (error) throw new Error(`Could not look up the project: ${error.message}`);
  return data.is_demo;
}
