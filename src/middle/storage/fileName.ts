const LONGEST_NAME = 100;

// "Black Sunday: why?" becomes "Black Sunday why.pdf", because a computer can't
// save a file with those characters in its name.
export function fileName(title: string, extension: string): string {
  const allowed = title.replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  // Array.from() keeps an emoji in one piece.
  const name = Array.from(allowed).slice(0, LONGEST_NAME).join("").trim();
  return `${name || "File"}.${extension}`;
}
