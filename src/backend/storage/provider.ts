// What every storage service must be able to do. The rest of the app never
// knows which one holds a file, so R2 and B2 can be added without touching it.

export type StorageProviderId = "supabase" | "r2" | "b2";

export interface StorageProvider {
  readonly id: StorageProviderId;
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  // A temporary link: files are private, so there are no permanent ones.
  createDownloadUrl(key: string, options: { fileName: string | null; expiresInSeconds: number }): Promise<string>;
  remove(key: string): Promise<void>;
}
