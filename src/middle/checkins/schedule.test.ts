import { describe, expect, it } from "vitest";
import { addDays, daysFrom } from "@/middle/projects/addDays";
import { quietTasks } from "@/middle/projects/overview/quiet";
import { task } from "@/middle/projects/overview/testData";
import { checkInDays, isCheckInOpen } from "./schedule";
import { mayCheckIn } from "./view";

describe("addDays and daysFrom", () => {
  it("cross months, years and the change to summer time", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(daysFrom("2027-03-13", "2027-03-15")).toBe(2);
    expect(daysFrom("2027-01-05", "2027-01-01")).toBe(-4);
  });
});

describe("checkInDays", () => {
  it("has two for a short project and three for a longer one", () => {
    expect(checkInDays("2027-01-01", "2027-01-10", "2027-01-05")).toEqual(["2027-01-04", "2027-01-07"]);
    expect(checkInDays("2027-01-01", "2027-01-21", "2027-01-05")).toEqual(["2027-01-06", "2027-01-11", "2027-01-16"]);
  });

  it("has none when there is hardly any time", () => {
    expect(checkInDays("2027-01-01", "2027-01-03", "2027-01-02")).toEqual([]);
    expect(checkInDays("2027-01-05", "2027-01-01", "2027-01-06")).toEqual([]);
  });

  it("is once a week without a due date", () => {
    expect(checkInDays("2027-01-01", null, "2027-01-07")).toEqual([]);
    expect(checkInDays("2027-01-01", null, "2027-01-16")).toEqual(["2027-01-08", "2027-01-15"]);
  });
});

describe("isCheckInOpen", () => {
  const days = ["2027-01-04", "2027-01-07"];

  it("opens on its day and closes with an answer", () => {
    expect(isCheckInOpen(days, [], "2027-01-03")).toBe(false);
    expect(isCheckInOpen(days, [], "2027-01-04")).toBe(true);
    expect(isCheckInOpen(days, ["2027-01-05"], "2027-01-06")).toBe(false);
  });

  it("opens again for the next one, and a missed one isn't asked twice", () => {
    expect(isCheckInOpen(days, ["2027-01-05"], "2027-01-07")).toBe(true);
    expect(isCheckInOpen(days, ["2027-01-08"], "2027-01-09")).toBe(false);
  });
});

describe("mayCheckIn", () => {
  it("only looks at one's own check-ins, by school day", () => {
    const project = { createdAt: "2027-01-01T15:00:00Z", dueDate: "2027-01-10" };
    const by = (userId: string) => ({ id: "c", userId, did: "x", blockers: null, createdAt: "2027-01-05T03:00:00Z" });
    const now = new Date("2027-01-05T20:00:00Z");
    expect(mayCheckIn([by("leo")], project, "me", now)).toBe(true);
    // Ten at night on the 4th in Virginia.
    expect(mayCheckIn([by("me")], project, "me", now)).toBe(false);
  });
});

describe("quietTasks", () => {
  const late = task({ id: "late", title: "Slides", ownerId: "leo", dueDate: "2027-01-09" });
  const quiet = (words: [string, string][], changes = {}) =>
    quietTasks("p", [{ ...late, ...changes }], [{ userId: "me" }, { userId: "leo" }], new Map(words), "me", "2027-01-12");

  it("offers to hand over a task after 3 late and silent days", () => {
    expect(quiet([])).toEqual([
      {
        title: "No word about “Slides” for 3 days or more",
        detail: "It’s late. If your group agrees, you can give it to someone else.",
        href: "/projects/p/tasks/late/edit",
      },
    ]);
  });

  it("stays silent when the owner wrote something lately, or the task isn't that late", () => {
    expect(quiet([["leo", "2027-01-10"]])).toEqual([]);
    expect(quiet([["leo", "2027-01-09"]])).toHaveLength(1);
    expect(quiet([], { dueDate: "2027-01-10" })).toEqual([]);
    expect(quiet([], { ownerId: "me" })).toEqual([]);
    expect(quiet([], { ownerId: null })).toEqual([]);
  });
});
