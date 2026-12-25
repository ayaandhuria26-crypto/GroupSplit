import { describe, expect, it } from "vitest";
import type { DemoProject } from "@/backend/demo/project";
import type { ReportRows } from "@/backend/report/rows";
import { scoreProject } from "@/backend/scoring/engine";
import { bestHours, openHours } from "@/middle/meetings/hours";
import { schoolDay } from "@/middle/projects/schoolDay";
import { buildReport } from "@/middle/report/buildReport";
import { groupPercents, numbersChanged } from "@/middle/report/input/confirmations";
import { projectRecord } from "@/middle/report/projectRecord";
import { viewReport } from "@/middle/report/views";
import { demoProject } from "./project";
import { NAMES, PEOPLE, TASKS, VISITOR, type Person } from "./story";

const ids = Object.fromEntries(PEOPLE.map((person) => [person, person])) as Record<Person, string>;
const now = new Date("2027-02-24T17:00:00Z");

// The same rows as src/backend/report/rows.ts would read from the database.
function reportRows(demo: DemoProject): ReportRows {
  return {
    project: {
      created_at: demo.project.created_at,
      due_date: demo.project.due_date,
      scoring_weights: { content: 35, tasks: 30, peer: 20, activity: 10, communication: 5 },
      peer_rating_enabled: true,
    },
    members: demo.members.map((member) => ({ ...member, profile: { school_email: `${member.user_id}@demo.invalid` } })),
    tasks: demo.tasks.map((task) => ({ ...task, size_source: "group_agreed" })),
    files: demo.files,
    copies: demo.copies,
    edits: demo.edits.map((edit) => ({ ...edit, external_editor_email: null })),
    gaps: demo.gaps,
    ratings: demo.ratings,
    excused: demo.excused,
    checkins: demo.checkins,
    comments: demo.comments,
    nudges: [],
    // Only what both people confirmed counts, and the visitor hasn't yet.
    together: [],
  };
}

// Goes through the real scoring in scoring/.
async function reportOf(demo: DemoProject) {
  const rows = reportRows(demo);
  const record = projectRecord(rows, now);
  return buildReport(rows, record, await scoreProject(record), now);
}

function titleOf(key: keyof typeof TASKS) {
  return TASKS[key].title;
}

describe("the report of the made-up project", () => {
  it("has clearly different shares, with one person a little below the fair range", async () => {
    const report = await reportOf(demoProject(ids, now));
    const student = viewReport(report, new Map(Object.entries(NAMES)), { as: "student", id: VISITOR });
    const teacher = viewReport(report, new Map(Object.entries(NAMES)), { as: "teacher" });

    const shares = Object.fromEntries(student.people.map(({ shortName, share }) => [shortName, share ?? 0]));
    expect(shares.Hannah).toBeGreaterThan(shares.Mateo + 3);
    expect(shares.Mateo).toBeGreaterThan(shares.Robin + 3);
    expect(shares.Robin).toBeGreaterThan(shares.Owen + 3);
    expect(student.ratings).toMatchObject({ counted: false, raters: 3, members: 4 });

    const standing = Object.fromEntries(teacher.details.map(({ name, standing, deduction }) => [name, { standing, deduction }]));
    expect(standing).toEqual({
      "Robin Ellis": { standing: "inside", deduction: null },
      "Hannah Brooks": { standing: "above", deduction: null },
      "Mateo Silva": { standing: "inside", deduction: null },
      "Owen Clarke": { standing: "below", deduction: expect.any(Number) },
    });
    expect(standing["Owen Clarke"].deduction).toBeLessThanOrEqual(8);
  });

  it("has two flags, both with an innocent reason", async () => {
    const { flags } = await reportOf(demoProject(ids, now));
    expect(flags).toEqual([
      { member: "robin", type: "big_block", evidence: { blocks: [expect.objectContaining({ words: 177 })] } },
      { member: "hannah", type: "deleted_others", evidence: { whose: { owen: expect.any(Number) } } },
    ]);
  });

  it("shows who wrote what, also after moving and typing at once", async () => {
    const report = await reportOf(demoProject(ids, now));
    const [text] = report.files.map((file) => file.text);
    const line = (start: string) => text.find(([piece]) => piece.text.startsWith(start));

    // Hannah moved this part to another place.
    expect(line("Two streets near")).toEqual([{ by: ["mateo"], edited: [], text: "Two streets near our school" }]);
    expect(line("How trees help")).toEqual([{ by: ["owen"], edited: [], text: "How trees help" }]);
    expect(line("Why it matters")).toEqual([{ by: ["hannah", "mateo"], edited: [], text: "Why it matters" }]);
    expect(line("People noticed")).toContainEqual({ by: ["hannah"], edited: ["mateo"], text: "3.7" });
    expect(line("Some people say")).toBeUndefined();

    expect(report.files.map((file) => file.gaps.length)).toEqual([0, 0, 1]);
  });

  it("stays interesting, and stays confirmed, when the visitor does everything they can", async () => {
    const demo = demoProject(ids, now);
    const before = groupPercents(await reportOf(demo))!;

    for (const task of demo.tasks) {
      task.agreed_by = [...PEOPLE];
      if (task.owner_id === VISITOR) task.completed_at ??= now.toISOString();
    }
    for (const [ratee_id, points] of Object.entries({ hannah: 34, mateo: 33, owen: 33 })) {
      demo.ratings.push({ rater_id: VISITOR, ratee_id, points, created_at: now.toISOString() });
    }
    const rows = { ...reportRows(demo), together: demo.together };
    const record = projectRecord(rows, now);
    const report = buildReport(rows, record, await scoreProject(record), now);

    expect(report.raters).toBe(4);
    expect(report.withRatings?.deductions).toEqual({ owen: expect.any(Number) });
    expect(numbersChanged(before, groupPercents(report)!)).toBe(false);
  });
});

describe("demoProject", () => {
  it("leaves something to do for the visitor", () => {
    const { tasks } = demoProject(ids, now);
    const titles = (picked: typeof tasks) => picked.map((task) => task.title);

    expect(titles(tasks.filter((task) => !task.agreed_by.includes(VISITOR)))).toEqual([titleOf("timing")]);
    expect(titles(tasks.filter((task) => task.owner_id === VISITOR && task.status !== "done"))).toEqual([titleOf("check")]);
    expect(titles(tasks.filter((task) => task.owner_id === null))).toEqual([titleOf("thermometers"), titleOf("handout")]);

    const isLate = (task: (typeof tasks)[number]) => task.completed_at && schoolDay(new Date(task.completed_at)) > task.due_date;
    expect(titles(tasks.filter(isLate))).toEqual([titleOf("tree")]);
  });

  it("has an hour that suits all three others, and none of them is over", () => {
    const { meeting, meetingAnswers } = demoProject(ids, now);
    const question = { firstDay: meeting.first_day, days: meeting.days, firstHour: meeting.first_hour, lastHour: meeting.last_hour };
    const answers = meetingAnswers.map(({ user_id, free }) => ({ userId: user_id, free }));
    const best = bestHours({ ...question, id: "m", topic: "", createdBy: null, picked: null, answers }, PEOPLE, now);
    expect(best[0].free).toHaveLength(3);
    expect(answers.map(({ userId }) => userId)).not.toContain(VISITOR);
    const possible = openHours({ ...question, topic: "" }, now);
    for (const { free } of answers) expect(possible).toEqual(expect.arrayContaining(free));
  });

  it("has a rating of 100 points from everyone but the visitor", () => {
    const given = Map.groupBy(demoProject(ids, now).ratings, ({ rater_id }) => rater_id);
    expect([...given.keys()].sort()).toEqual(["hannah", "mateo", "owen"]);
    for (const [rater, rows] of given) {
      expect(rows.map(({ ratee_id }) => ratee_id).sort()).toEqual(PEOPLE.filter((person) => person !== rater).sort());
      expect(rows.reduce((sum, { points }) => sum + points, 0)).toBe(100);
    }
  });

  // Every day of a week, and the days right after the clocks change.
  it.each([
    "2027-02-22", "2027-02-23", "2027-02-24", "2027-02-25", "2027-02-26", "2027-02-27", "2027-02-28",
    "2027-03-15", "2026-11-02",
  ])("fits when today is %s", (today) => {
    for (const time of ["05:30:00", "20:00:00"]) {
      const moment = new Date(`${today}T${time}Z`);
      const demo = demoProject(ids, moment);

      const past = [
        demo.project.created_at,
        ...demo.members.map((row) => row.joined_at),
        ...demo.tasks.flatMap((row) => [row.created_at, row.completed_at ?? row.created_at]),
        ...demo.files.map((row) => row.linked_at),
        ...demo.copies.map((row) => row.taken_at),
        ...demo.edits.map((row) => row.occurred_at),
        ...demo.gaps.flatMap((row) => [row.gap_from, row.gap_to]),
        ...demo.checkins.map((row) => row.created_at),
        ...demo.comments.map((row) => row.sent_at),
        ...demo.reportComments.map((row) => row.created_at),
      ].map((iso) => schoolDay(new Date(iso)));

      const isWeekend = (day: string) => [0, 6].includes(new Date(`${day}T12:00:00Z`).getUTCDay());
      expect([...past, demo.project.due_date].filter(isWeekend)).toEqual([]);
      expect(past.every((day) => day < schoolDay(moment))).toBe(true);
      expect(demo.project.due_date > schoolDay(moment)).toBe(true);

      for (const { id } of demo.files) {
        const times = demo.copies.filter((copy) => copy.linked_item_id === id).map((copy) => copy.taken_at);
        expect(times).toEqual([...new Set(times)].sort());
      }
    }
  });
});
