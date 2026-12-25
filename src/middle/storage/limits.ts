const MB = 1024 * 1024;

// Supabase's free plan holds 1 GB for everyone together, so each person gets a
// small share until R2 and B2 are connected. The planned limit is 2 GB each.
export const USER_QUOTA_BYTES = 50 * MB;
// For the PDFs the site makes itself.
export const MAX_FILE_BYTES = 20 * MB;
// For what people upload. Vercel refuses anything over 4.5 MB.
export const MAX_UPLOAD_BYTES = 4 * MB;

const PDF = "application/pdf";
const WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const POWERPOINT = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

// How each kind of file has to start. A browser only guesses the type from the
// name, so the first letters are checked too. No HTML or SVG: both can carry scripts.
const STARTS: Record<string, (start: string) => boolean> = {
  [PDF]: (start) => start.startsWith("%PDF"),
  "image/jpeg": (start) => start.startsWith("\u00ff\u00d8\u00ff"),
  "image/png": (start) => start.startsWith("\u0089PNG"),
  "image/webp": (start) => start.startsWith("RIFF") && start.slice(8, 12) === "WEBP",
  [WORD]: (start) => start.startsWith("PK"),
  [POWERPOINT]: (start) => start.startsWith("PK"),
};

export const UPLOAD_TYPES = Object.keys(STARTS);

export type UploadRefusal = "empty" | "too_large" | "unsupported_type";

export function checkUpload(file: { type: string; body: Uint8Array }): UploadRefusal | null {
  if (file.body.byteLength === 0) return "empty";
  if (file.body.byteLength > MAX_UPLOAD_BYTES) return "too_large";
  const start = String.fromCharCode(...file.body.subarray(0, 12));
  return Object.hasOwn(STARTS, file.type) && STARTS[file.type](start) ? null : "unsupported_type";
}

export function isPicture(type: string): boolean {
  return type.startsWith("image/");
}

const EXTENSIONS: Record<string, string> = {
  [PDF]: "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  [WORD]: "docx",
  [POWERPOINT]: "pptx",
};

export function extensionOf(type: string): string {
  return EXTENSIONS[type] ?? "bin";
}
