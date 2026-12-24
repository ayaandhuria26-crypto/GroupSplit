import { randomBytes } from "node:crypto";
import type { Person } from "./story";

// Demo accounts need an email address like every other account. These are long
// and random, so nobody can guess one, and ".invalid" is a name that no real
// address can ever have. They start with the day, so old ones are easy to find.

export function newAddresses(people: readonly Person[], now: Date): string[] {
  const visit = randomBytes(16).toString("hex");
  return people.map((person) => `${firstAddressOf(now)}-${visit}-${person}@demo.invalid`);
}

// Sorts before every address that was made on this day or later.
export function firstAddressOf(day: Date): string {
  return `demo-${day.toISOString().slice(0, 10)}`;
}
