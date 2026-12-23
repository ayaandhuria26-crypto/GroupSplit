const MB = 1024 * 1024;

// Supabase's free plan holds 1 GB for everyone together, so each person gets a
// small share until R2 and B2 are connected. The planned limit is 2 GB each.
export const USER_QUOTA_BYTES = 50 * MB;
export const MAX_FILE_BYTES = 20 * MB;

// No HTML or SVG: both can carry scripts.
const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

export type UploadRefusal = "empty" | "too_large" | "unsupported_type";

export function checkUpload(file: { size: number; type: string }): UploadRefusal | null {
  if (file.size === 0) return "empty";
  if (file.size > MAX_FILE_BYTES) return "too_large";
  return ALLOWED_TYPES.has(file.type) ? null : "unsupported_type";
}
