import { describe, expect, it } from "vitest";
import { initials, personClass } from "./people";

describe("personClass", () => {
  it("gives each member their own colour", () => {
    expect(personClass(0)).toBe("person-1");
    expect(personClass(5)).toBe("person-6");
  });

  it("uses grey for a seventh member and for people no longer in the group", () => {
    expect(personClass(6)).toBe("person-none");
    expect(personClass(-1)).toBe("person-none");
  });
});

describe("initials", () => {
  it("uses the first and last name", () => {
    expect(initials("Ayaan Dhuria")).toBe("AD");
    expect(initials("Mary Jane van Dyke")).toBe("MD");
  });

  it("handles one name, extra spaces and nothing", () => {
    expect(initials("maya")).toBe("M");
    expect(initials("  leo   ortiz ")).toBe("LO");
    expect(initials(" ")).toBe("?");
  });
});
