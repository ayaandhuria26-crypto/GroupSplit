import { describe, expect, it } from "vitest";
import type { ScoringResult } from "@/backend/scoring/types";
import { buildReport } from "./buildReport";
import { projectRecord } from "./projectRecord";
import { copy, member, ratings, rows, task } from "./testData";

const now = new Date("2027-01-15T20:00:00Z");

const nothingScored: ScoringResult = {
  signals: { content: null, tasks: null, peer: null, activity: null, communication: null },
  shares: null,
  evidence: null,
  fair_range: [23, 43],
  deductions: {},
  evidence_deductions: {},
  files: [],
  days: {},
  flags: [],
};

function build(input: Parameters<typeof rows>[0], result: Partial<ScoringResult> = {}) {
  const data = rows(input);
  return buildReport(data, projectRecord(data, now), { ...nothingScored, ...result }, now);
}

describe("buildReport", () => {
  it("covers every school day so far", () => {
    expect(build({})).toMatchObject({ firstDay: "2027-01-04", lastDay: "2027-01-15", madeAt: now.toISOString() });
  });

  it("counts finished, late and not agreed tasks for their owner", () => {
    const { tasks, sizeSources } = build({
      tasks: [
        task("maya", { completed_at: "2027-01-08T15:00:00Z", due_date: "2027-01-08" }),
        // 1:00 in the night after the due date in Virginia
        task("maya", { completed_at: "2027-01-09T06:00:00Z", due_date: "2027-01-08" }),
        task("maya", { completed_at: "2027-01-09T06:00:00Z", agreed_by: ["maya"], size_source: "teacher" }),
        task("leo"),
        task(null),
      ],
    });
    expect(tasks.maya).toEqual({ total: 3, done: 3, onTime: 2, notAgreed: 1 });
    expect(tasks.leo).toEqual({ total: 1, done: 0, onTime: 0, notAgreed: 0 });
    expect(tasks.sam).toEqual({ total: 0, done: 0, onTime: 0, notAgreed: 0 });
    expect(sizeSources).toEqual({ group_agreed: 4, teacher: 1 });
  });

  it("counts people who were invited and never joined, and who has rated everyone", () => {
    const report = build({
      members: [member("maya"), member("leo"), member("sam"), { user_id: null, joined_at: null, profile: null }],
      ratings: ratings({ maya: { leo: 60, sam: 40 }, leo: { maya: 100 } }),
    });
    expect(report).toMatchObject({ members: ["maya", "leo", "sam"], neverJoined: 1, raters: 1 });
  });

  it("puts each file’s words, text and gaps together", () => {
    const { files } = build(
      {
        copies: [copy("a", "2027-01-05T15:00:00Z", "Hello there")],
        gaps: [{ linked_item_id: "essay", gap_from: "2027-01-06T15:00:00Z", gap_to: null, reason: "google_disconnected" }],
      },
      {
        files: [
          { id: "essay", wrote: { maya: 2 }, edited: {}, shared: { maya: 1 }, text: [[{ by: ["maya"], edited: [], text: "Hello there" }]], slides: [0] },
        ],
      },
    );
    expect(files[0]).toMatchObject({
      title: "History essay",
      wrote: { maya: 2 },
      together: { maya: 1 },
      slides: [0],
      gaps: [{ from: "2027-01-06T15:00:00Z", to: null, reason: "google_disconnected" }],
    });
  });

  it("keeps the numbers with and without ratings apart", () => {
    const report = build({}, {
      shares: { maya: 50, leo: 30, sam: 20 },
      evidence: { maya: 40, leo: 35, sam: 25 },
      deductions: { sam: 7 },
      evidence_deductions: {},
    });
    expect(report.withRatings).toEqual({ shares: { maya: 50, leo: 30, sam: 20 }, deductions: { sam: 7 } });
    expect(report.withoutRatings).toEqual({ shares: { maya: 40, leo: 35, sam: 25 }, deductions: {} });
  });
});
