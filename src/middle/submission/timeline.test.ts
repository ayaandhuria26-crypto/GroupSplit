import { describe, expect, it } from "vitest";
import { storedReport } from "@/middle/report/testData";
import { viewReport } from "@/middle/report/views";
import { buildTimeline } from "./timeline";

const names = new Map([
  ["maya", "Maya Patel"],
  ["leo", "Leo Kim"],
  ["sam", "Sam Ortiz"],
  ["alex", "Alex Chen"],
]);

function timeline(viewer: "teacher" | "link", report = storedReport()) {
  return buildTimeline(report, viewReport(report, names, { as: viewer }).people, viewer);
}

// The first five days, to keep the expected answers short.
const week = (days: Record<string, Record<string, number>>, overrides = {}) =>
  storedReport({ firstDay: "2027-01-04", lastDay: "2027-01-08", days: { maya: {}, leo: {}, sam: {}, alex: {}, ...days }, ...overrides });

describe("buildTimeline", () => {
  it("has every date from the first to the last day, also the ones without work", () => {
    const { days } = timeline("teacher");
    expect(days).toHaveLength(12);
    expect([days[0].day, days[11].day]).toEqual(["2027-01-04", "2027-01-15"]);
  });

  it("gives the teacher a row for each person, in the order that gives them their colour", () => {
    const { rows } = timeline("teacher");
    expect(rows.map(({ person }) => person)).toEqual([
      { name: "Maya Patel", shortName: "Maya", index: 0 },
      { name: "Leo Kim", shortName: "Leo", index: 1 },
      { name: "Sam Ortiz", shortName: "Sam", index: 2 },
      { name: "Alex Chen", shortName: "Alex", index: 3 },
    ]);
    expect(rows.map(({ daysWorked }) => daysWorked)).toEqual([1, 1, 0, 1]);
    expect(rows[0].words.slice(0, 3)).toEqual([null, 300, null]);
  });

  it("gives the link one row for the whole group and nobody’s name", () => {
    const report = week({ maya: { "2027-01-05": 100.4 }, leo: { "2027-01-05": 50.3 }, sam: { "2027-01-07": 8 } });
    const { rows, daysWorked } = timeline("link", report);
    expect(rows).toEqual([{ person: null, words: [null, 151, null, 8, null], daysWorked: 2 }]);
    expect(daysWorked).toBe(2);
    expect(JSON.stringify(timeline("link", report))).not.toMatch(/maya|leo|sam|alex/i);
  });

  it("keeps the group’s row out of the link when it would show one person’s days", () => {
    const pair = week({ maya: { "2027-01-05": 100 }, leo: { "2027-01-06": 50 }, sam: { "2027-01-06": 0 } });
    expect(timeline("link", pair)).toMatchObject({ rows: [], daysWorked: 2 });
    expect(timeline("teacher", pair).rows).toHaveLength(4);
  });

  it("tells an edit without new words apart from no edit", () => {
    const { rows } = timeline("teacher", week({ leo: { "2027-01-06": 0 } }));
    expect(rows[1]).toMatchObject({ words: [null, null, 0, null, null], daysWorked: 1 });
  });

  it("marks the days on which a file couldn’t be looked at", () => {
    const [essay] = storedReport().files;
    const gaps = [
      // From 8 PM on January 5 to 1 AM on January 6 in Virginia.
      { from: "2027-01-06T01:00:00+00:00", to: "2027-01-06T06:00:00+00:00", reason: "google_disconnected" },
      // Not over yet when the report was made.
      { from: "2027-01-08T15:00:00+00:00", to: null, reason: "file_unavailable" },
    ];
    const { days } = timeline("teacher", week({}, { files: [essay, { ...essay, id: "slides", gaps }] }));
    expect(days.map(({ tracked }) => tracked)).toEqual([true, false, false, true, false]);
  });

  it("keeps the days of someone who deleted their account", () => {
    const report = storedReport();
    const people = viewReport(report, new Map([["maya", "Maya Patel"]]), { as: "teacher" }).people;
    const { rows } = buildTimeline(report, people, "teacher");
    expect(rows[1]).toMatchObject({ person: { name: "Former member 1" }, daysWorked: 1 });
  });

  it("works for a project that is one day old", () => {
    const { days, rows } = timeline("teacher", storedReport({ firstDay: "2027-01-04", lastDay: "2027-01-04", days: {} }));
    expect(days).toHaveLength(1);
    expect(rows[0]).toMatchObject({ words: [null], daysWorked: 0 });
  });
});
