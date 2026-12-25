// British English leaves out the comma before "and": "Leo, Priya and Sam".
const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

// "Leo", "Leo and Priya", "Leo, Priya and 2 others"
export function listOf(items: readonly string[], limit = 3): string {
  if (items.length <= limit) return list.format(items);
  const shown = items.slice(0, limit - 1);
  return list.format([...shown, `${items.length - shown.length} others`]);
}

// How the others call this person: their first name, or their full name when two
// people share the first one.
export function firstNameOf(members: readonly { userId: string; name: string }[], userId: string | null): string {
  return shortNames(members, "").find((member) => member.userId === userId)?.name ?? "A teammate";
}

// The group as it's named in short notes: the viewer first, as "you", then
// first names. Two people with the same first name keep their full names.
export function shortNames<Person extends { userId: string; name: string }>(
  members: readonly Person[],
  viewerId: string,
): Person[] {
  const firstName = (name: string) => name.trim().split(/\s+/)[0];
  const isShared = (person: Person) =>
    members.some((other) => other.userId !== person.userId && firstName(other.name) === firstName(person.name));

  const others = members
    .filter((member) => member.userId !== viewerId)
    .map((member) => ({ ...member, name: isShared(member) ? member.name : firstName(member.name) || member.name }));
  const viewer = members.filter((member) => member.userId === viewerId).map((member) => ({ ...member, name: "you" }));
  return [...viewer, ...others];
}
