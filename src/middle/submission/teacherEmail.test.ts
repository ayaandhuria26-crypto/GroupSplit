import { describe, expect, it } from "vitest";
import { checkTeacherEmail } from "./teacherEmail";

const group = new Set(["maya@school.test"]);

describe("checkTeacherEmail", () => {
  it("may be left empty", () => {
    expect(checkTeacherEmail("  ", group)).toEqual({ ok: true, email: null });
  });

  it("keeps an address the way Google writes it", () => {
    expect(checkTeacherEmail(" Ortiz@School.Test ", group)).toEqual({ ok: true, email: "ortiz@school.test" });
  });

  it("refuses what can’t be an address", () => {
    for (const typed of ["ortiz", "ortiz@school", "ms ortiz@school.test", "a@b@school.test", `${"o".repeat(250)}@school.test`]) {
      expect(checkTeacherEmail(typed, group).ok, typed).toBe(false);
    }
  });

  it("refuses someone in the group, who would see everyone’s private parts", () => {
    expect(checkTeacherEmail("Maya@school.test", group)).toMatchObject({
      ok: false,
      error: expect.stringContaining("someone in your group"),
    });
  });
});
