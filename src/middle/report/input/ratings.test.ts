import { describe, expect, it } from "vitest";
import { canRate, checkRatings, GROUP_CHANGED, groupChangeNote, pointsField, pointsLine, splitEvenly, typedPoints } from "./ratings";

const GROUP = ["leo", "sam", "priya"];

const wrongOf = (typed: Record<string, string>) => {
  const check = checkRatings(typed, GROUP);
  return check.ok ? null : [check.error, check.wrong];
};

describe("reading the form", () => {
  it("finds every teammate's box and nothing else", () => {
    const form = new FormData();
    form.set("projectId", "p1");
    form.set(pointsField("leo"), " 40 ");
    form.set(pointsField("sam"), "");
    expect(typedPoints(form)).toEqual({ leo: "40", sam: "" });
  });
});

describe("checkRatings", () => {
  it("takes whole numbers that add up to 100", () => {
    expect(checkRatings({ leo: "40", sam: "60", priya: "0" }, GROUP)).toEqual({
      ok: true,
      points: { leo: 40, sam: 60, priya: 0 },
    });
  });

  it("wants a number for everyone, even if it is 0", () => {
    expect(wrongOf({ leo: "100", sam: "", priya: "" })).toEqual(["Give everyone a number. It can be 0.", ["sam", "priya"]]);
  });

  it.each(["33.5", "-10", "101", "1e2", "ten"])("refuses %s", (typed) => {
    expect(wrongOf({ leo: typed, sam: "50", priya: "50" })).toEqual(["Use whole numbers from 0 to 100.", ["leo"]]);
  });

  it("says how far off the total is", () => {
    expect(wrongOf({ leo: "40", sam: "30", priya: "20" })).toEqual(["Your points add up to 90. Give out 10 more.", []]);
    expect(wrongOf({ leo: "40", sam: "40", priya: "25" })).toEqual(["Your points add up to 105. Take 5 away.", []]);
  });

  it("notices a form that was opened before someone joined or left", () => {
    expect(wrongOf({ leo: "50", sam: "50" })).toEqual([GROUP_CHANGED, []]);
    expect(wrongOf({ leo: "50", sam: "50", priya: "0", zoe: "0" })).toEqual([GROUP_CHANGED, []]);
    expect(wrongOf({ leo: "50", sam: "50", zoe: "0" })).toEqual([GROUP_CHANGED, []]);
  });
});

describe("pointsLine", () => {
  it.each([
    [["", ""], "100 points to give", false],
    [["40", ""], "60 points left to give", false],
    [["40", "59"], "1 point left to give", false],
    [["40", "60"], "All 100 points given", true],
    [["60", "45"], "5 points too many", false],
    [["33.3", "60"], "Use whole numbers from 0 to 100.", false],
  ])("for %j it says %s", (typed, text, done) => {
    expect(pointsLine(typed)).toEqual({ text, done });
  });
});

describe("splitEvenly", () => {
  it("always gives out exactly 100", () => {
    expect(splitEvenly(3)).toEqual([34, 33, 33]);
    for (let people = 2; people <= 120; people++) {
      const points = splitEvenly(people);
      expect(points).toHaveLength(people);
      expect(points.reduce((sum, amount) => sum + amount, 0)).toBe(100);
    }
  });
});

describe("groupChangeNote", () => {
  const LEO = { userId: "leo", name: "Leo" };
  const SAM = { userId: "sam", name: "Sam" };
  const ZOE = { userId: "zoe", name: "Zoe" };

  it("asks for a new split when someone joined", () => {
    expect(groupChangeNote({ leo: 60, sam: 40 }, [LEO, SAM, ZOE])).toContain("Zoe joined");
    // Somebody else may have left at the same time.
    expect(groupChangeNote({ leo: 60, sam: 40 }, [LEO, ZOE])).toContain("Zoe joined");
  });

  it("mentions it when someone left", () => {
    expect(groupChangeNote({ leo: 60, sam: 30, zoe: 10 }, [LEO, SAM])).toContain("Someone left");
  });

  it("says nothing when nothing changed, or nothing was saved", () => {
    expect(groupChangeNote({ leo: 60, sam: 40 }, [LEO, SAM])).toBeNull();
    expect(groupChangeNote({}, [LEO, SAM])).toBeNull();
  });
});

it("needs a group of three", () => {
  expect([1, 2, 3, 4].map(canRate)).toEqual([false, false, true, true]);
});
