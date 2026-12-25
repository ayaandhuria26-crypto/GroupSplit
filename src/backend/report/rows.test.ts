import { beforeEach, describe, expect, it, vi } from "vitest";
import { encodeContent } from "../snapshots/store";
import { loadReportRows } from "./rows";

type Row = Record<string, unknown>;
type Database = { tables: Record<string, Row[]>; beforeReading: (table: string) => Promise<void> | void };

const database = vi.hoisted((): Database => ({ tables: {}, beforeReading: () => {} }));

// Answers like Supabase, with a query that can only do what this one needs.
vi.mock("../supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    from(table: string) {
      let isWanted = (_row: Row) => true;
      const read = async (from: number) => {
        await database.beforeReading(table);
        return { data: (database.tables[table] ?? []).filter(isWanted).slice(from, from + 1000), error: null };
      };
      const query = {
        select: () => query,
        eq: () => query,
        order: () => query,
        not(column: string) {
          isWanted = (row) => row[column] !== null;
          return query;
        },
        range: (from: number) => ({ returns: () => read(from) }),
        single: async () => ({ data: { created_at: "2027-01-04T15:00:00Z" }, error: null }),
      };
      return query;
    },
  }),
}));

beforeEach(() => {
  database.tables = {};
  database.beforeReading = () => {};
});

describe("loadReportRows", () => {
  it("knows who wrote a copy that is saved at the same moment", async () => {
    database.beforeReading = async (table) => {
      if (table !== "snapshots") return;
      await new Promise((resolve) => setTimeout(resolve, 5));
      database.tables.snapshots = [{ id: "copy", content_gz: encodeContent("Dust.") }];
      database.tables.activity_events = [{ snapshot_id: "copy", user_id: "maya" }];
    };
    const { copies, edits } = await loadReportRows("p1");
    expect(copies).toEqual([{ id: "copy", text: "Dust." }]);
    expect(edits).toEqual([{ snapshot_id: "copy", user_id: "maya" }]);
  });

  it("only takes comments on a task, confirmed days off, and work together that both agree on", async () => {
    database.tables = {
      messages: [{ task_id: null }, { task_id: "sources" }],
      excused_days: [{ confirmed_by: null }, { confirmed_by: "teacher" }],
      together_tags: [{ confirmed_at: null }, { confirmed_at: "2027-01-09T15:00:00Z" }],
    };
    const { comments, excused, together } = await loadReportRows("p1");
    expect([comments, excused, together]).toEqual([
      [{ task_id: "sources" }],
      [{ confirmed_by: "teacher" }],
      [{ confirmed_at: "2027-01-09T15:00:00Z" }],
    ]);
  });
});
