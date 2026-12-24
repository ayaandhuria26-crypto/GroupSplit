import { describe, expect, it } from "vitest";
import { nextTwoWeeks, soonestFirst } from "./calendar";

const TODAY = "2027-02-20";
const project = (name: string, dueDate: string | null, status: "active" | "submitted" = "active") => ({ name, dueDate, status });

describe("nextTwoWeeks", () => {
  it("starts today, runs 14 days and crosses into the next month", () => {
    const days = nextTwoWeeks(TODAY, [{ title: "Intro", dueDate: "2027-03-05" }], []);
    expect(days).toHaveLength(14);
    expect(days?.[0].date).toBe("2027-02-20");
    expect(days?.[9].date).toBe("2027-03-01");
    expect(days?.[13]).toEqual({ date: "2027-03-05", tasks: ["Intro"], projects: [] });
  });

  it("puts tasks and projects on their day", () => {
    const days = nextTwoWeeks(TODAY, [{ title: "Intro", dueDate: "2027-02-21" }], [project("Poster", "2027-02-21")]);
    expect(days?.[1]).toEqual({ date: "2027-02-21", tasks: ["Intro"], projects: ["Poster"] });
  });

  it("is empty when nothing is due in that time", () => {
    const outside = [
      { title: "Late", dueDate: "2027-02-19" },
      { title: "Far away", dueDate: "2027-03-06" },
      { title: "Whenever", dueDate: null },
    ];
    expect(nextTwoWeeks(TODAY, outside, [])).toBeNull();
    expect(nextTwoWeeks(TODAY, [], [project("Handed in", "2027-02-21", "submitted")])).toBeNull();
  });

  it("keeps every day when the clocks change", () => {
    const days = nextTwoWeeks("2027-03-10", [{ title: "Intro", dueDate: "2027-03-15" }], []);
    expect(new Set(days?.map((day) => day.date)).size).toBe(14);
    expect(days?.[4].date).toBe("2027-03-14");
  });
});

describe("soonestFirst", () => {
  it("puts what's next on top and what's over at the bottom", () => {
    const order = soonestFirst(
      [
        project("handed in", "2027-02-21", "submitted"),
        project("last month", "2027-01-20"),
        project("no date", null),
        project("yesterday", "2027-02-19"),
        project("next month", "2027-03-20"),
        project("today", "2027-02-20"),
      ],
      TODAY,
    );
    expect(order.map((item) => item.name)).toEqual(["today", "next month", "no date", "yesterday", "last month", "handed in"]);
  });

  it("keeps the given order when dates are the same", () => {
    const order = soonestFirst([project("a", null), project("b", null), project("c", TODAY), project("d", TODAY)], TODAY);
    expect(order.map((item) => item.name)).toEqual(["c", "d", "a", "b"]);
  });
});
