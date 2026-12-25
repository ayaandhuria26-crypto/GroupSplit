// Who shares the credit for an edit. Everyone who confirmed that they worked on
// a file together on some day counts as a writer of what any of them typed in
// it on that day.

export type ConfirmedTag = { linked_item_id: string; section_ref: string; tagged_by: string; tagged_user_id: string };

export function togetherEditors(
  editors: readonly string[],
  fileId: string,
  day: string,
  tags: readonly ConfirmedTag[],
): string[] {
  const sessions = Map.groupBy(
    tags.filter((tag) => tag.linked_item_id === fileId && tag.section_ref === day),
    (tag) => tag.tagged_by,
  );
  const all = new Set(editors);
  for (const [starter, session] of sessions) {
    const people = [starter, ...session.map((tag) => tag.tagged_user_id)];
    if (people.some((person) => editors.includes(person))) people.forEach((person) => all.add(person));
  }
  return [...all];
}
