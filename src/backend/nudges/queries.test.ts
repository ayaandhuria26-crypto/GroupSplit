import { beforeEach, describe, expect, it, vi } from "vitest";

// What the database has, and what it was asked for.
const { tables, asked } = vi.hoisted(() => ({
  tables: {} as Record<string, object[]>,
  asked: [] as string[],
}));

// Like Supabase: 1,000 rows at most, whatever somebody asks for.
vi.mock("../supabase/admin", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  const answer = async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    asked.push(url.href);
    const [offset, limit] = ["offset", "limit"].map((name) => url.searchParams.get(name));
    const start = Number(offset ?? 0);
    const rows = tables[url.pathname.split("/").at(-1) ?? ""].slice(start, start + Math.min(Number(limit ?? 1000), 1000));
    return new Response(JSON.stringify(rows), { headers: { "content-type": "application/json" } });
  };
  return { createSupabaseAdminClient: () => createClient("https://db.test", "key", { global: { fetch: answer } }) };
});

const { listDueTasks, listNudgesAboutDueTasks } = await import("./queries");

beforeEach(() => {
  asked.length = 0;
});

describe("reading what the reminders need", () => {
  it("also works for a school with thousands of late tasks", async () => {
    tables.tasks = Array.from({ length: 1500 }, (_, index) => ({ id: `task-${index}`, project_id: "p", owner_id: "o", due_date: "2027-02-01" }));
    tables.nudges = Array.from({ length: 2300 }, (_, index) => ({ task_id: `task-${index}`, to_id: "o" }));

    expect(await listDueTasks("2027-02-21")).toHaveLength(1500);
    expect(await listNudgesAboutDueTasks("2027-02-21")).toHaveLength(2300);
    // Web servers refuse an address of more than about 8,000 characters.
    expect(Math.max(...asked.map((address) => address.length))).toBeLessThan(1000);
  });
});
