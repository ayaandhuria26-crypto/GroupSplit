import { describe, expect, it } from "vitest";
import type { ProjectMember } from "@/backend/projects/queries";
import { groupPeople } from "./groupPeople";
import { task } from "./testData";

function member(userId: string | null, name: string | null, overrides: Partial<ProjectMember> = {}): ProjectMember {
  return { id: `row-${userId}`, userId, name, role: "member", joinedAt: "2026-12-01T12:00:00Z", ...overrides };
}

const createdBy = "maya";
const members = [member("maya", "Maya"), member("leo", "Leo")];

describe("groupPeople", () => {
  it("adds up what each person has taken on and finished", () => {
    const tasks = [
      task({ ownerId: "maya", size: "L", status: "done" }),
      task({ ownerId: "maya", size: "M", status: "doing" }),
      task({ ownerId: "leo", size: "S" }),
    ];
    const [maya, leo] = groupPeople({ members, tasks, createdBy }, "leo");
    expect(maya).toMatchObject({ name: "Maya", points: 5, donePoints: 3, startedProject: true, isViewer: false });
    expect(leo).toMatchObject({ name: "Leo", points: 1, donePoints: 0, startedProject: false, isViewer: true });
  });

  it("lists members who have no tasks yet, and ignores tasks nobody has", () => {
    const people = groupPeople({ members, tasks: [task({ ownerId: null, size: "L" })], createdBy }, "maya");
    expect(people.map((person) => [person.name, person.points])).toEqual([
      ["Maya", 0],
      ["Leo", 0],
    ]);
  });

  it("keeps the finished work of someone who left, without their name", () => {
    const tasks = [
      task({ ownerId: "sam", size: "M", status: "done" }),
      task({ ownerId: "sam", size: "S", status: "done" }),
    ];
    const people = groupPeople({ members, tasks, createdBy }, "maya");
    expect(people).toHaveLength(3);
    expect(people[2]).toMatchObject({ name: "Former member", standing: "left", points: 3, donePoints: 3 });
  });

  it("puts people who haven't joined last and gives them no points", () => {
    const people = groupPeople(
      { members: [member(null, null, { joinedAt: null }), ...members], tasks: [], createdBy },
      "maya",
    );
    expect(people.map((person) => person.standing)).toEqual(["joined", "joined", "invited"]);
  });

  it("leaves out deleted accounts", () => {
    const withDeleted = [...members, member(null, null)];
    expect(groupPeople({ members: withDeleted, tasks: [], createdBy: null }, "maya")).toHaveLength(2);
  });
});
