import { describe, expect, it } from "vitest";
import { firstAddressOf, newAddresses } from "./addresses";
import { PEOPLE } from "./story";

const now = new Date("2027-01-15T12:00:00Z");

describe("newAddresses", () => {
  it("gives everyone an address that can’t exist outside, in the same order", () => {
    const addresses = newAddresses(PEOPLE, now);
    expect(addresses.map((address) => address.match(/-([a-z]+)@demo\.invalid$/)?.[1])).toEqual(PEOPLE);
    // An email address has at most 64 characters before the @.
    for (const address of addresses) expect(address.indexOf("@")).toBeLessThanOrEqual(64);
  });

  it("never gives the same ones twice, also at the same moment", () => {
    const visits = Array.from({ length: 50 }, () => newAddresses(PEOPLE, now));
    expect(new Set(visits.flat()).size).toBe(50 * PEOPLE.length);
  });
});

describe("firstAddressOf", () => {
  it("comes after every address of the day before, and before the first one of that day", () => {
    const limit = firstAddressOf(now);
    const madeAt = (moment: string) => newAddresses(PEOPLE, new Date(moment));

    for (const address of madeAt("2027-01-14T23:59:59Z")) expect(address < limit).toBe(true);
    for (const address of madeAt("2027-01-15T00:00:00Z")) expect(address > limit).toBe(true);
  });

  it("stays in order over the end of a year", () => {
    expect(firstAddressOf(new Date("2026-12-31T12:00:00Z")) < firstAddressOf(new Date("2027-01-01T12:00:00Z"))).toBe(true);
  });
});
