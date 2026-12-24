import { describe, expect, it } from "vitest";
import { storedReport } from "@/middle/report/testData";
import type { ReportView, ReportViewer, StoredReport } from "@/middle/report/types";
import { viewReport } from "@/middle/report/views";
import {
  counted,
  deductionText,
  differentForStudentsText,
  fairShareText,
  missingFrom,
  readerOf,
  sourceText,
  standingText,
} from "./sentences";

const names = new Map([
  ["maya", "Maya Patel"],
  ["leo", "Leo Kim"],
  ["sam", "Sam Ortiz"],
  ["alex", "Alex Chen"],
]);
const teacher: ReportViewer = { as: "teacher" };
const link: ReportViewer = { as: "link" };
const leo: ReportViewer = { as: "student", id: "leo" };

const view = (viewer: ReportViewer, report: Partial<StoredReport> = {}): ReportView =>
  viewReport(storedReport(report), names, viewer);

const three = ["maya", "leo", "sam"];
const two = ["maya", "leo"];
const noShares = { withRatings: null, withoutRatings: null };

describe("readerOf", () => {
  it("tells a student, the teacher and the link apart", () => {
    expect(readerOf(view(leo))).toBe("student");
    expect(readerOf(view(teacher))).toBe("teacher");
    expect(readerOf(view(link))).toBe("link");
  });
});

describe("counted", () => {
  it("uses the plural for everything but 1", () => {
    expect(counted(0, "word")).toBe("0 words");
    expect(counted(1, "word")).toBe("1 word");
    expect(counted(1204, "word")).toBe("1,204 words");
    expect(counted(2, "person", "people")).toBe("2 people");
  });
});

describe("sourceText", () => {
  it("names what the shares come from", () => {
    expect(sourceText(view(leo), false)).toBe(
      "Worked out from 1 linked file, 8 finished tasks and the group’s ratings on Jan 15, 2027, 3:00 PM.",
    );
  });

  it("leaves out ratings that aren’t in the shares, and tasks that don’t count", () => {
    const tally = { total: 2, done: 2, onTime: 2, notAgreed: 1 };
    const report = { raters: 3, tasks: { maya: tally, leo: tally, sam: tally, alex: tally } };
    expect(sourceText(view(leo, report), false)).toContain("from 1 linked file and 4 finished tasks on");
  });

  it("says how it starts, or in a project that is turned in that there was nothing", () => {
    expect(sourceText(view(leo, noShares), true)).toMatch(/^There is nothing to go on yet\./);
    expect(sourceText(view(leo, noShares), false)).toMatch(/^There was nothing to go on:/);
  });
});

describe("fairShareText", () => {
  it("gives the even share and the range around it", () => {
    expect(fairShareText(view(link, { members: three, fairRange: [70 / 3, 130 / 3] }))).toBe(
      "With 3 people, an even share is 33.3%. Anything from 23.3% to 43.3% counts as fair.",
    );
  });

  it("says nothing to somebody on their own", () => {
    expect(fairShareText(view(link, { members: ["maya"] }))).toBeNull();
  });
});

describe("what is missing about the ratings", () => {
  const ratingsText = (viewer: ReportViewer, report: Partial<StoredReport>) =>
    missingFrom(view(viewer, report)).find(({ title }) => title === "Teammates’ ratings")?.text;
  const { signals } = storedReport();
  const noRatings = { signals: { ...signals, peer: null } };

  it("is nothing when they count, or when there are no teammates", () => {
    expect(ratingsText(leo, {})).toBeUndefined();
    expect(ratingsText(teacher, { raters: 2 })).toBeUndefined();
    expect(ratingsText(leo, { members: ["leo"], raters: 0, ...noRatings })).toBeUndefined();
  });

  it("tells students why they don’t count", () => {
    expect(ratingsText(leo, { ratingsOn: false, raters: 0, ...noRatings })).toBe("They’re turned off for this project.");
    expect(ratingsText(leo, { members: two, raters: 0, ...noRatings })).toBe("They need at least 3 people.");
    expect(ratingsText(leo, { raters: 0, ...noRatings })).toBe(
      "Nobody rated their teammates, and ratings only count when everyone has.",
    );
    expect(ratingsText(leo, { raters: 3 })).toBe(
      "3 of 4 people rated their teammates, and ratings only count when everyone has.",
    );
  });

  it("never lets a group of three think that one more rating would make them count", () => {
    const onlyTeacher = "In a group of 3 they would show who gave what, so only the teacher sees them.";
    expect(ratingsText(leo, { members: three, raters: 2 })).toBe(onlyTeacher);
    expect(ratingsText(link, { members: three, raters: 3 })).toBe(onlyTeacher);
  });

  it("tells the teacher that one rater isn’t enough", () => {
    expect(ratingsText(teacher, { raters: 1, ...noRatings })).toBe(
      "1 of 4 people rated their teammates, and it takes at least 2.",
    );
  });
});

describe("missingFrom", () => {
  it("lists tasks, words and people without a share", () => {
    const tally = { total: 2, done: 2, onTime: 2, notAgreed: 0 };
    const tasks = { maya: { ...tally, notAgreed: 1 }, leo: tally, sam: tally, alex: tally };
    expect(missingFrom(view(leo, { tasks, neverJoined: 1 }))).toEqual([
      { title: "1 finished task", text: "Not everyone agreed to it." },
      { title: "Before it was linked: 40 words", text: "Nobody gets credit for what was already there." },
      { title: "1 person never joined", text: "They were invited, but have no share here." },
    ]);
  });
});

describe("differentForStudentsText", () => {
  it("says nothing when everybody sees the same shares", () => {
    expect(differentForStudentsText(view(teacher))).toBeNull();
    expect(differentForStudentsText(view(teacher, { ratingsOn: false, raters: 0, signals: { ...storedReport().signals, peer: null } }))).toBeNull();
  });

  it("gives the teacher the reason when only they get the ratings", () => {
    expect(differentForStudentsText(view(teacher, { raters: 3 }))).toContain("because only 3 of 4 people rated.");
    expect(differentForStudentsText(view(teacher, { members: three, raters: 2 }))).toContain("because in a group of 3");
  });
});

describe("standingText", () => {
  const range: [number, number] = [17.5, 32.5];

  it("compares a share with the fair range", () => {
    expect(standingText(true, 38, "above", range)).toBe("Your share of 38% is above the fair range of 17.5% to 32.5%.");
    expect(standingText(false, 25, "inside", range)).toBe("25% is inside the fair range of 17.5% to 32.5%.");
  });

  it("explains it when rounding moves a share over the edge", () => {
    // The shares on the page add up to 100, so 17.4 can become 18, and 17.6 can become 17.
    expect(standingText(false, 18, "below", range)).toBe(
      "18% is just below the fair range of 17.5% to 32.5%. The 18% is rounded.",
    );
    expect(standingText(false, 17, "inside", range)).toContain("17% is just inside the fair range");
    expect(standingText(true, 33, "inside", range)).toContain("Your share of 33% is just inside the fair range");
    expect(standingText(true, 32, "above", range)).toContain("The 32% is rounded.");
  });
});

describe("deductionText", () => {
  it("shows what it would do to a grade, and who decides", () => {
    expect(deductionText(21, "teacher", false)).toBe(
      "GroupSplit suggests taking 21% off the grade: an 80 would become a 63. It’s only a suggestion, and you decide.",
    );
    expect(deductionText(5, "student", true)).toBe(
      "If your group turned it in now, GroupSplit would suggest taking 5% off the grade: an 80 would become a 76. It’s only a suggestion, and your teacher decides.",
    );
  });
});
