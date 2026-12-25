import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { decodeContent } from "../snapshots/store";
import { createSupabaseAdminClient } from "../supabase/admin";
import { listDemoProjects, writeDemoProject, type DemoProject } from "./project";

vi.mock("../supabase/admin");

const MOMENT = "2027-01-12T20:30:00.000Z";
const LATER = "2027-01-13T20:30:00.000Z";

const demo: DemoProject = {
  project: {
    id: "hot-cities",
    name: "Why cities get hotter",
    class_name: "Earth science",
    due_date: "2027-01-20",
    created_by: "robin",
    created_at: MOMENT,
  },
  members: [{ user_id: "robin", role: "creator", joined_at: MOMENT, created_at: MOMENT }],
  tasks: [
    {
      id: "tree",
      title: "Write what a tree does",
      description: null,
      size: "M",
      owner_id: "robin",
      due_date: "2027-01-15",
      status: "done",
      created_at: MOMENT,
      completed_at: LATER,
      agreed_by: ["robin"],
    },
  ],
  files: [{ id: "report", external_id: "demo-report", title: "Report", mime_type: "doc", linked_by: "robin", linked_at: MOMENT }],
  copies: [
    { id: "first", linked_item_id: "report", taken_at: MOMENT, previous_check_at: null, text: "Trees" },
    { id: "second", linked_item_id: "report", taken_at: LATER, previous_check_at: MOMENT, text: "A tree’s shade is cool." },
  ],
  edits: [
    { linked_item_id: "report", snapshot_id: "second", user_id: "robin", type: "edit", occurred_at: LATER, size_of_change: 4 },
  ],
  gaps: [],
  ratings: [],
  excused: [],
  together: [{ linked_item_id: "report", section_ref: "2027-01-13", tagged_by: "owen", tagged_user_id: "robin" }],
  meeting: {
    id: "talk",
    created_by: "owen",
    topic: "Practice",
    first_day: "2027-01-14",
    days: 3,
    first_hour: 15,
    last_hour: 20,
    created_at: LATER,
  },
  meetingAnswers: [{ user_id: "owen", free: ["2027-01-14T16"] }],
  statuses: [{ user_id: "owen", kind: "busy", note: "Away", until_day: "2027-01-16" }],
  checkins: [],
  comments: [],
  reportComments: [],
  takenOver: [{ actor_id: "robin", details: { task_id: "tree", title: "Trees", from: "owen", to: "robin" }, created_at: MOMENT }],
};

type Row = Record<string, unknown>;

// The tables in the order they were written.
let written: string[];
let rows: Record<string, Row[]>;
let broken: string | null;

const update = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  written = [];
  rows = {};
  broken = null;
  update.mockReturnValue({ eq: async () => ({ error: broken === "agreement" ? { message: "no database" } : null }) });

  vi.mocked(createSupabaseAdminClient).mockReturnValue({
    from: (table: string) => ({
      insert: async (added: Row | Row[]) => {
        if (table === broken) return { error: { message: "no database" } };
        written.push(table);
        rows[table] = [added].flat();
        return { error: null };
      },
      update,
    }),
  } as never);
});

describe("writeDemoProject", () => {
  it("marks the project as a demo, and puts every row in it", async () => {
    await writeDemoProject(demo);
    expect(rows.projects).toEqual([{ ...demo.project, is_demo: true }]);
    expect(rows.meeting_answers).toEqual([{ user_id: "owen", free: ["2027-01-14T16"], meeting_id: "talk" }]);
    for (const table of written.slice(1).filter((name) => name !== "meeting_answers")) {
      for (const row of rows[table]) expect(row.project_id).toBe("hot-cities");
    }
  });

  it("writes everything after what it points to", async () => {
    await writeDemoProject(demo);
    expect(written.slice(0, 2)).toEqual(["projects", "members"]);
    expect(written.slice(2, 4).sort()).toEqual(["linked_items", "tasks"]);
    expect(written.indexOf("activity_events")).toBeGreaterThan(written.indexOf("snapshots"));
    expect(written.indexOf("meeting_answers")).toBeGreaterThan(written.indexOf("meetings"));
  });

  it.each([
    ["projects", []],
    ["members", ["projects"]],
    ["tasks", ["projects", "members", "linked_items"]],
    ["linked_items", ["projects", "members", "tasks"]],
  ])("stops when %s can’t be written", async (table, before) => {
    broken = table;
    await expect(writeDemoProject(demo)).rejects.toThrow("no database");
    expect(written).toEqual(before);
    expect(update).not.toHaveBeenCalled();
  });

  it.each(["snapshots", "peer_ratings", "agreement"])("doesn’t count as done when %s can’t be written", async (part) => {
    broken = part;
    await expect(writeDemoProject(demo)).rejects.toThrow("no database");
    if (part === "snapshots") expect(written).not.toContain("activity_events");
  });

  // The database empties both when a task is new.
  it("says once more who agreed to a task and when it was finished", async () => {
    await writeDemoProject(demo);
    expect(update).toHaveBeenCalledExactlyOnceWith({ agreed_by: ["robin"], completed_at: LATER });
  });

  it("saves copies that can be read again, and remembers the last one like a real check", async () => {
    await writeDemoProject(demo);
    const last = "A tree’s shade is cool.";
    const hash = createHash("sha256").update(last).digest("hex");

    expect(rows.snapshots.map((row) => decodeContent(String(row.content_gz)))).toEqual(["Trees", last]);
    expect(rows.snapshots[1]).toMatchObject({ content_sha256: hash });
    // There is no such column.
    expect(rows.snapshots[1]).not.toHaveProperty("text");
    expect(rows.tracking_state).toEqual([
      expect.objectContaining({ linked_item_id: "report", last_success_at: LATER, content_sha256: hash }),
    ]);
  });
});

describe("listDemoProjects", () => {
  // What it finds is deleted.
  it("never finds a real project, but does find one that was left over", async () => {
    const eq = vi.fn();
    const or = vi.fn();
    eq.mockReturnValue({ or });
    or.mockReturnValue({ returns: async () => ({ data: [{ id: "hot-cities" }], error: null }) });
    vi.mocked(createSupabaseAdminClient).mockReturnValue({ from: () => ({ select: () => ({ eq }) }) } as never);

    await expect(listDemoProjects(["robin", "hannah"])).resolves.toEqual(["hot-cities"]);
    expect(eq).toHaveBeenCalledWith("is_demo", true);
    expect(or).toHaveBeenCalledWith("created_by.is.null,created_by.in.(robin,hannah)");
  });
});
