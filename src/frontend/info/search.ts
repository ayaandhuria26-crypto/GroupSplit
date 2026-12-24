// True when every word of the search is somewhere in the text.
export function matchesSearch(text: string, search: string): boolean {
  const simpleText = simplify(text);
  return simplify(search)
    .split(/\s+/)
    .every((word) => simpleText.includes(word));
}

// People type "cant" or "can't" for "can’t", and "wifi" for "Wi-Fi".
function simplify(text: string): string {
  return text.toLowerCase().replace(/['’-]/g, "");
}
