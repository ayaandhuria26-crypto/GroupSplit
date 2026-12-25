import { describe, expect, it } from "vitest";
import type { TaskOverview } from "@/backend/projects/queries";
import { countTasks, firstName, percentDone, upcomingTasksFor } from "./progress";

const ME = "me";
const THEM = "them";

function task(overrides: Partial<TaskOverview>): TaskOverview {
  return { id: "t", title: "Task", status: "todo", ownerId: null, dueDate: null, agreedBy: [], ...overrides };
}

describe("countTasks", () => {
  it("counts by status, my open tasks and tasks awaiting my agreement", () => {
    const counts = countTasks(
      [
        task({ status: "todo", ownerId: ME, agreedBy: [ME] }),
        task({ status: "doing", ownerId: ME }),
        task({ status: "done", ownerId: ME }),
        task({ status: "todo", ownerId: THEM, agreedBy: [THEM] }),
      ],
      ME,
    );

    expect(counts).toEqual({ total: 4, todo: 2, doing: 1, done: 1, myOpen: 2, awaitingMyAgreement: 2 });
  });

  it("doesn't ask for agreement on finished tasks", () => {
    expect(countTasks([task({ status: "done" })], ME).awaitingMyAgreement).toBe(0);
  });

  it("handles no tasks", () => {
    expect(countTasks([], ME)).toEqual({ total: 0, todo: 0, doing: 0, done: 0, myOpen: 0, awaitingMyAgreement: 0 });
  });
});

describe("percentDone", () => {
  it("is 0 with no tasks", () => {
    expect(percentDone({ total: 0, done: 0 })).toBe(0);
  });

  it("rounds down so 99.x% never shows as 100%", () => {
    expect(percentDone({ total: 200, done: 199 })).toBe(99);
    expect(percentDone({ total: 3, done: 1 })).toBe(33);
  });

  it("is 100 when everything is done", () => {
    expect(percentDone({ total: 4, done: 4 })).toBe(100);
  });
});

describe("upcomingTasksFor", () => {
  const projects = [
    {
      id: "p1",
      name: "Poster",
      status: "active" as const,
      tasks: [
        task({ id: "a", ownerId: ME, dueDate: "2027-01-20" }),
        task({ id: "b", ownerId: ME }),
        task({ id: "c", ownerId: THEM, dueDate: "2027-01-01" }),
        task({ id: "d", ownerId: ME, status: "done", dueDate: "2027-01-02" }),
      ],
    },
    { id: "p2", name: "Essay", status: "active" as const, tasks: [task({ id: "e", ownerId: ME, dueDate: "2027-01-05" })] },
  ];

  it("keeps only my unfinished tasks, soonest first, undated last", () => {
    expect(upcomingTasksFor(projects, ME).map((t) => t.id)).toEqual(["e", "a", "b"]);
  });

  it("skips projects that are already handed in", () => {
    const submitted = projects.map((project) => ({ ...project, status: "submitted" as const }));
    expect(upcomingTasksFor(submitted, ME)).toEqual([]);
  });

  it("carries the project name", () => {
    const [first] = upcomingTasksFor(projects, ME);
    expect(first).toEqual({ id: "e", title: "Task", dueDate: "2027-01-05", projectId: "p2", projectName: "Essay" });
  });
});

describe("firstName", () => {
  it("takes the first word", () => {
    expect(firstName("Ayaan Dhuria")).toBe("Ayaan");
    expect(firstName("  Mia  ")).toBe("Mia");
    expect(firstName("Ms. Rivera")).toBe("Ms. Rivera");
  });

  it("returns null for missing names", () => {
    expect(firstName(null)).toBeNull();
    expect(firstName("   ")).toBeNull();
  });
});
