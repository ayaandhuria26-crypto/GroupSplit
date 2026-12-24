import { describe, expect, it } from "vitest";
import { comingBack, goodbyeEffects } from "./goodbyeEffects";

const leo = { openTasks: 2, trackedFiles: 1 };

describe("goodbyeEffects", () => {
  it("says what the group loses in an open project", () => {
    expect(goodbyeEffects(leo, "they", "active")).toEqual([
      "Their 2 unfinished tasks go back to the group.",
      "A file they linked stops being tracked until someone else links it again.",
      "Their finished tasks and their writing stay in the project’s record.",
    ]);
  });

  it("says that nothing changes once it is turned in or archived", () => {
    for (const status of ["submitted", "archived"] as const) {
      expect(goodbyeEffects(leo, "you", status)).toEqual([
        "Your tasks and your writing stay in the project’s record and in the report.",
      ]);
    }
  });
});

describe("comingBack", () => {
  it("only offers the invite code while it works", () => {
    expect(comingBack("you", "active")).toMatch(/with the invite code/);
    expect(comingBack("they", "active")).toMatch(/let them back in/);
    expect(comingBack("you", "submitted")).toMatch(/can’t come back unless your group takes it back/);
    expect(comingBack("they", "archived")).toMatch(/can’t come back\.$/);
  });
});
