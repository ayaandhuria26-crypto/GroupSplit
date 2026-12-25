import { describe, expect, it } from "vitest";
import { evenSplitText, workloadByPerson } from "./workload";

const members = [
  { userId: "a", name: "Maya" },
  { userId: "b", name: "Leo" },
];

function task(size: "S" | "M" | "L", ownerId: string | null, ownerName: string | null = null) {
  return { size, ownerId, ownerName };
}

describe("workloadByPerson", () => {
  it("adds up points for each member", () => {
    const loads = workloadByPerson([task("L", "a"), task("S", "a"), task("S", "b")], members);
    expect(loads.map((load) => [load.name, load.points, load.percent])).toEqual([
      ["Maya", 4, 80],
      ["Leo", 1, 20],
    ]);
  });

  it("lists members who have nothing yet", () => {
    expect(workloadByPerson([task("M", "a")], members)[1]).toEqual({ userId: "b", name: "Leo", points: 0, percent: 0 });
  });

  it("puts tasks nobody took last", () => {
    const loads = workloadByPerson([task("M", null), task("M", "b")], members);
    expect(loads.at(-1)).toEqual({ userId: null, name: "No owner", points: 2, percent: 50 });
  });

  it("keeps finished work of someone who left", () => {
    const loads = workloadByPerson([task("S", "gone", "Sam")], members);
    expect(loads[2]).toEqual({ userId: "gone", name: "Sam", points: 1, percent: 100 });
  });

  it("never gives away more than 100 percent", () => {
    const percents = (tasks: ReturnType<typeof task>[]) => workloadByPerson(tasks, []).map((load) => load.percent);
    // Rounded one by one, these would be 17, 17 and 67.
    expect(percents([task("S", "a"), task("S", "b"), task("L", "c"), task("S", "c")])).toEqual([17, 17, 66]);
    // And these eight times 13. Equal parts always get equal numbers.
    expect(percents([..."abcdefgh"].map((id) => task("M", id)))).toEqual(Array(8).fill(12));
  });

  it("handles a project with no tasks", () => {
    expect(workloadByPerson([], members).every((load) => load.percent === 0)).toBe(true);
  });
});

describe("evenSplitText", () => {
  it("gives one number when it divides evenly, and two when it doesn't", () => {
    expect(evenSplitText(12, 4)).toContain("An even split is 3 points each.");
    expect(evenSplitText(4, 4)).toContain("An even split is 1 point each.");
    expect(evenSplitText(13, 4)).toContain("An even split is 3 or 4 points each.");
  });

  it("doesn't talk about zero points each when there are few tasks", () => {
    expect(evenSplitText(3, 8)).toBe("There’s less than one point per person so far.");
  });
});
