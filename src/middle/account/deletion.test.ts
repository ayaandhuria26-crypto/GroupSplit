import { describe, expect, it } from "vitest";
import { isDeleteConfirmed, soloProjects } from "./deletion";

describe("isDeleteConfirmed", () => {
  it.each(["DELETE", "delete", "Delete ", "  DELETE\n"])("accepts %j", (typed) => {
    expect(isDeleteConfirmed(typed)).toBe(true);
  });

  it.each(["", "   ", "DELET", "DELETE ME", "D E L E T E", "yes", null, undefined, 1, new Blob()])(
    "refuses %j",
    (typed) => {
      expect(isDeleteConfirmed(typed)).toBe(false);
    },
  );
});

describe("soloProjects", () => {
  const project = (id: string, memberIds: string[], classId: string | null = null) => ({
    id,
    name: id,
    classId,
    memberIds,
  });
  const names = (projects: ReturnType<typeof project>[]) => soloProjects(projects, "maya").map(({ name }) => name);

  it("finds the ones where nobody else is left", () => {
    expect(names([project("alone", ["maya"]), project("group", ["maya", "leo"])])).toEqual(["alone"]);
  });

  it("never includes a project the person isn't in", () => {
    expect(names([project("someone else's", ["leo"]), project("empty", [])])).toEqual([]);
  });

  it("leaves a project alone when a teacher can open it", () => {
    expect(names([project("in a class", ["maya"], "class-1")])).toEqual([]);
  });
});
