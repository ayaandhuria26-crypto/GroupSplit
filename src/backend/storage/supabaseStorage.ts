import "server-only";
import { createSupabaseAdminClient } from "../supabase/admin";
import type { StorageProvider } from "./provider";

// Created by supabase/migrations/20261222030000_file_storage.sql.
const BUCKET = "project-files";

export const supabaseStorage: StorageProvider = {
  id: "supabase",

  async put(key, body, contentType) {
    const { error } = await createSupabaseAdminClient()
      .storage.from(BUCKET)
      .upload(key, body, { contentType, upsert: false });
    if (error) throw new Error(`Could not store the file: ${error.message}`);
  },

  async createDownloadUrl(key, { fileName, expiresInSeconds }) {
    const { data, error } = await createSupabaseAdminClient()
      .storage.from(BUCKET)
      .createSignedUrl(key, expiresInSeconds);
    if (error) throw new Error(`Could not create a download link: ${error.message}`);

    // `download` makes the browser save the file instead of opening it. Supabase's own
    // option for it writes "(1)" as "%281%29" in the name.
    const url = new URL(data.signedUrl);
    if (fileName) url.searchParams.set("download", fileName);
    return url.href;
  },

  async remove(key) {
    const { error } = await createSupabaseAdminClient().storage.from(BUCKET).remove([key]);
    if (error) throw new Error(`Could not delete the file: ${error.message}`);
  },
};
