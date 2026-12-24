import { describe, expect, it } from "vitest";
import { listOf, shortNames } from "./names";

describe("listOf", () => {
  it("joins names the way people say them", () => {
    expect(listOf(["Leo"])).toBe("Leo");
    expect(listOf(["Leo", "Priya"])).toBe("Leo and Priya");
    expect(listOf(["Leo", "Priya", "Sam"])).toBe("Leo, Priya and Sam");
  });

  it("counts the rest when there are too many", () => {
    expect(listOf(["Leo", "Priya", "Sam", "Noor"])).toBe("Leo, Priya and 2 others");
    expect(listOf(["you", "Leo", "Priya", "Sam", "Noor", "Eli", "Ada"])).toBe("you, Leo and 5 others");
  });
});

describe("shortNames", () => {
  const person = (userId: string, name: string) => ({ userId, name });

  it("uses first names and puts the viewer first", () => {
    const group = [person("a", "Leo Park"), person("b", "Maya Chen"), person("c", "Priya")];
    expect(shortNames(group, "b").map((member) => member.name)).toEqual(["you", "Leo", "Priya"]);
  });

  it("keeps full names when two people share a first name", () => {
    const group = [person("a", "Sam Ortiz"), person("b", "Sam Lee"), person("c", "Leo Park")];
    expect(shortNames(group, "c").map((member) => member.name)).toEqual(["you", "Sam Ortiz", "Sam Lee"]);
  });
});
