import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ProjectQueryError } from "../projects/queries";

// "We worked on this together", about one file on one day. Every function takes
// the caller's client, so the database decides who may say, confirm or remove it.

export type TogetherTag = {
  id: string;
  fileId: string;
  // A calendar date in school time, like 2027-02-21.
  day: string;
  taggedBy: string;
  taggedUserId: string;
  isConfirmed: boolean;
};

function fail(context: string, error: { message: string; code?: string }): never {
  throw new ProjectQueryError(`${context}: ${error.message}`, error.code);
}

// Newest day first.
export async function listTogetherTags(supabase: SupabaseClient, projectId: string): Promise<TogetherTag[]> {
  const { data, error } = await supabase
    .from("together_tags")
    .select("id, linked_item_id, section_ref, tagged_by, tagged_user_id, confirmed_at")
    .eq("project_id", projectId)
    .order("section_ref", { ascending: false })
    .order("created_at")
    .returns<
      {
        id: string;
        linked_item_id: string;
        section_ref: string;
        tagged_by: string;
        tagged_user_id: string;
        confirmed_at: string | null;
      }[]
    >();

  if (error) fail("listTogetherTags", error);
  return (data ?? []).map((row) => ({
    id: row.id,
    fileId: row.linked_item_id,
    day: row.section_ref,
    taggedBy: row.tagged_by,
    taggedUserId: row.tagged_user_id,
    isConfirmed: row.confirmed_at !== null,
  }));
}

export async function addTogetherTags(
  supabase: SupabaseClient,
  tag: { projectId: string; fileId: string; day: string; taggedBy: string; teammates: string[] },
): Promise<void> {
  const { error } = await supabase.from("together_tags").insert(
    tag.teammates.map((teammate) => ({
      project_id: tag.projectId,
      linked_item_id: tag.fileId,
      section_ref: tag.day,
      tagged_by: tag.taggedBy,
      tagged_user_id: teammate,
    })),
  );
  if (error) fail("addTogetherTags", error);
}

export async function confirmTogetherTag(supabase: SupabaseClient, projectId: string, tagId: string): Promise<void> {
  const { error } = await supabase
    .from("together_tags")
    .update({ confirmed_at: new Date().toISOString() })
    .eq("project_id", projectId)
    .eq("id", tagId)
    .is("confirmed_at", null);
  if (error) fail("confirmTogetherTag", error);
}

export async function removeTogetherTag(supabase: SupabaseClient, projectId: string, tagId: string): Promise<void> {
  const { error } = await supabase.from("together_tags").delete().eq("project_id", projectId).eq("id", tagId);
  if (error) fail("removeTogetherTag", error);
}
