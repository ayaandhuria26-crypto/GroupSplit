import { describe, expect, it } from "vitest";
import { storedReport } from "./testData";
import { viewReport } from "./views";

const names = new Map([
  ["maya", "Maya Patel"],
  ["leo", "Leo Kim"],
  ["sam", "Sam Ortiz"],
  ["alex", "Alex Chen"],
]);
const teacher = { as: "teacher" } as const;
const link = { as: "link" } as const;
const student = (id: string) => ({ as: "student", id }) as const;

const sharesFor = (report = storedReport(), viewer: Parameters<typeof viewReport>[2] = link) =>
  viewReport(report, names, viewer).people.map(({ share }) => share);

describe("who sees which numbers", () => {
  it("gives a student only their own details, the teacher everyone’s and the link none", () => {
    const people = (viewer: Parameters<typeof viewReport>[2]) => viewReport(storedReport(), names, viewer).details.map(({ id }) => id);
    expect(people(student("leo"))).toEqual(["leo"]);
    expect(people(teacher)).toEqual(["maya", "leo", "sam", "alex"]);
    expect(people(link)).toEqual([]);
    expect(people(student("stranger"))).toEqual([]);
  });

  it("puts nothing about a teammate’s flags, signals or deduction in a student’s page", () => {
    const page = JSON.stringify(viewReport(storedReport(), names, student("leo")));
    expect(page).not.toContain("tiny");
    expect(page).not.toContain("back and forth");
    expect(page).not.toContain("deduction\":21");
    expect(page).not.toContain("deduction\":11");
  });

  it("shows rating flags to the teacher only", () => {
    const flagsOfAlex = (viewer: Parameters<typeof viewReport>[2]) =>
      viewReport(storedReport(), names, viewer).details.find(({ id }) => id === "alex")?.flags.map(({ type }) => type);
    expect(flagsOfAlex(teacher)).toEqual(["tiny_edits", "ratings_differ"]);
    expect(flagsOfAlex(student("alex"))).toEqual(["tiny_edits"]);
  });

  it("counts ratings for everyone once all four have rated", () => {
    expect(sharesFor()).toEqual([38, 28, 24, 10]);
    expect(sharesFor(storedReport(), student("leo"))).toEqual([38, 28, 24, 10]);
  });

  it("keeps ratings out of the students’ and the link’s numbers until then", () => {
    const report = storedReport({ raters: 3 });
    expect(sharesFor(report, student("leo"))).toEqual([37, 26, 23, 14]);
    expect(sharesFor(report, link)).toEqual([37, 26, 23, 14]);
    expect(sharesFor(report, teacher)).toEqual([38, 28, 24, 10]);
    expect(viewReport(report, names, student("alex")).details[0].deduction).toBe(11);
    expect(viewReport(report, names, teacher).details[3].deduction).toBe(21);
  });

  it("never counts them in a group of three, where they would show who gave what", () => {
    const members = ["maya", "leo", "sam"];
    const report = storedReport({
      members,
      raters: 3,
      withRatings: { shares: { maya: 50, leo: 30, sam: 20 }, deductions: {} },
      withoutRatings: { shares: { maya: 45, leo: 30, sam: 25 }, deductions: {} },
    });
    expect(sharesFor(report, student("leo"))).toEqual([45, 30, 25]);
    expect(viewReport(report, names, student("leo")).ratings.counted).toBe(false);

    const ratings = viewReport(report, names, student("leo")).details[0].signals.find(({ name }) => name === "peer");
    expect(ratings).toMatchObject({ percent: null, note: expect.stringContaining("group of three") });
    expect(sharesFor(report, teacher)).toEqual([50, 30, 20]);
  });
});

describe("viewReport", () => {
  it("compares everyone with the fair range", () => {
    const { details, fairShare } = viewReport(storedReport(), names, teacher);
    expect(fairShare).toBe(25);
    expect(details.map(({ standing }) => standing)).toEqual(["above", "inside", "inside", "below"]);
    expect(details.map(({ deduction }) => deduction)).toEqual([null, null, null, 21]);
  });

  it("explains a signal that has nothing to go on", () => {
    const [maya] = viewReport(storedReport(), names, teacher).details;
    expect(maya.signals.map(({ name, percent }) => [name, percent])).toEqual([
      ["content", 50],
      ["tasks", 25],
      ["peer", 40],
      ["activity", 30],
      ["communication", null],
    ]);
    expect(maya.signals[4].note).toBe("There are no check-ins or comments on tasks.");
  });

  it("lists somebody’s days by date", () => {
    // With more than one file they come out of the scoring file by file.
    const days = { leo: { "2027-01-12": 80, "2027-01-14": 5, "2027-01-06": 100 } };
    const [leo] = viewReport(storedReport({ days }), names, student("leo")).details;
    expect(leo.days.map(({ day }) => day)).toEqual(["2027-01-06", "2027-01-12", "2027-01-14"]);
  });

  it("always lists the signals in the same order", () => {
    // This is how the database sorts the weights.
    const weights = { peer: 20, tasks: 30, content: 35, activity: 10, communication: 5 };
    const [maya] = viewReport(storedReport({ weights }), names, teacher).details;
    expect(maya.signals.map(({ name }) => name)).toEqual(["content", "tasks", "peer", "activity", "communication"]);
  });

  it("shows how much each signal counts and what it adds to the share", () => {
    const { people, details } = viewReport(storedReport(), names, teacher);
    // Without the 5 of staying in touch, the other four make up all of it.
    expect(details[0].signals.map(({ counts }) => counts)).toEqual([37, 32, 21, 10, 0]);
    expect(details[0].signals.map(({ adds }) => adds)).toEqual([18, 8, 9, 3, 0]);
    for (const { index, signals } of details) {
      expect(signals.reduce((sum, { adds }) => sum + adds, 0)).toBe(people[index].share);
    }
  });

  it("doesn’t count ratings a student can’t see", () => {
    const [leo] = viewReport(storedReport({ raters: 3 }), names, student("leo")).details;
    const ratings = leo.signals.find(({ name }) => name === "peer");
    expect(ratings).toMatchObject({ weight: 20, percent: null, counts: 0, adds: 0 });
    expect(leo.signals.map(({ counts }) => counts)).toEqual([47, 40, 0, 13, 0]);
    expect(leo.signals.reduce((sum, { adds }) => sum + adds, 0)).toBe(26);
  });

  it("uses first names, and full names for two people who share one", () => {
    const twins = new Map([...names, ["sam", "Leo Ortiz"]]);
    const { people, writers } = viewReport(storedReport(), twins, link);
    expect(people.map(({ shortName }) => shortName)).toEqual(["Maya", "Leo Kim", "Leo Ortiz", "Alex"]);
    expect(writers.leo).toEqual({ name: "Leo Kim", index: 1 });
  });

  it("keeps words from outside the group apart and says whose they are", () => {
    const [essay] = storedReport().files;
    const report = storedReport({
      files: [{ ...essay, wrote: { maya: 10, before: 40, unknown: 3, "outside-1": 5, "outside-2": 6, "left-the-group": 7 } }],
    });
    const { otherWords, people } = viewReport(report, names, link);
    expect(otherWords.map(({ name, words }) => [name, words])).toEqual([
      ["Before it was linked", 40],
      ["Unknown editor", 3],
      ["Unlinked editor 1", 5],
      ["Unlinked editor 2", 6],
      ["Former member", 7],
    ]);
    expect(otherWords[1].why).toBe("Google didn’t say who typed them.");
    expect(otherWords[2].why).toBe(otherWords[3].why);
    expect(new Set(otherWords.map(({ why }) => why)).size).toBe(4);
    expect(people[0].sentence).toContain("Wrote 100% of the group’s words");
  });

  it("still tells people apart after they deleted their accounts", () => {
    const { people } = viewReport(storedReport(), new Map([["maya", "Maya Patel"], ["sam", "Sam Ortiz"]]), link);
    expect(people.map(({ name }) => name)).toEqual(["Maya Patel", "Former member 1", "Sam Ortiz", "Former member 2"]);
    expect(people.map(({ shortName }) => shortName)).toEqual(["Maya", "Former member 1", "Sam", "Former member 2"]);
  });

  it("has no shares while there is nothing to go on", () => {
    const report = storedReport({
      withRatings: null,
      withoutRatings: null,
      signals: { content: null, tasks: null, peer: null, activity: null, communication: null },
      files: [],
    });
    const { people, details } = viewReport(report, names, student("leo"));
    expect(people.map(({ share }) => share)).toEqual([null, null, null, null]);
    expect(details[0]).toMatchObject({ standing: null, deduction: null });
  });
});
