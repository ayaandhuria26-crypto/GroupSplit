// Colours are never reused inside a group. A seventh person and up gets grey,
// and their initials and name still tell them apart.
const PERSON_COLORS = 6;

// The class sets --person to that member's colour (see globals.css).
export function personClass(index: number): string {
  return index >= 0 && index < PERSON_COLORS ? `person-${index + 1}` : "person-none";
}

// "Ayaan Dhuria" -> "AD", "Maya" -> "M"
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const letters = words.length === 1 ? [words[0]] : [words[0], words[words.length - 1]];
  return letters.map((word) => Array.from(word)[0].toUpperCase()).join("");
}
