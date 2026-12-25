import { beforeEach, describe, expect, it, vi } from "vitest";
import { listConfirmations, listReportComments } from "@/backend/report/input";
import { loadPeopleNames } from "@/backend/report/names";
import { loadSubmissionByToken, type Submission } from "@/backend/submission/store";
import { findTurnedInProject, findVisitor, type Visitor } from "@/backend/submission/teacherPage";
import { listUploads } from "@/backend/uploads/queries";
import { getSessionUser } from "@/middle/auth/session";
import { storedReport } from "@/middle/report/testData";
import { isTeacher, loadTeacherLink, type TeacherPageData } from "./teacherLink";

vi.mock("@/backend/report/input");
vi.mock("@/backend/report/names");
vi.mock("@/backend/submission/store");
vi.mock("@/backend/submission/teacherPage");
vi.mock("@/backend/uploads/queries");
vi.mock("@/backend/supabase/admin", () => ({ createSupabaseAdminClient: vi.fn() }));
vi.mock("@/middle/auth/session", () => ({ getSessionUser: vi.fn() }));

const TOKEN = "hD1LGLMZEvfjGOSdQh0bMVHuUlJfRyEZ";
const PROJECT = "5e8b1c1e-3f1d-4d4f-9a53-0f3a1f0b9c11";
const NAMES = new Map([
  ["maya", "Maya Patel"],
  ["leo", "Leo Kim"],
  ["sam", "Sam Ortiz"],
  ["alex", "Alex Chen"],
]);

const ortiz: Visitor = { id: "ortiz", schoolEmail: "ortiz@school.test", isDemo: false };

function submission(overrides: Partial<Submission> = {}): Submission {
  return {
    projectId: PROJECT,
    report: { ...storedReport(), openChecks: [{ key: "tasks", text: "1 of 8 tasks wasn’t done, and nobody had it." }] },
    files: [
      { id: "essay", title: "History essay", kind: "document", storedFileId: "stored-essay", problem: null },
      { id: "slides", title: "Slides", kind: "presentation", storedFileId: null, problem: "Google couldn’t open this file." },
    ],
    token: TOKEN,
    teacherEmail: "ortiz@school.test",
    submittedAt: "2027-01-15T20:02:00+00:00",
    submittedBy: "maya",
    takenBackAt: null,
    ...overrides,
  };
}

// What the database has for a project that was taken back.
const takenBack = () =>
  submission({ takenBackAt: "2027-01-16T12:00:00+00:00", report: {} as Submission["report"], files: [] });

function signedInAs(visitor: Visitor | null) {
  vi.mocked(getSessionUser).mockResolvedValue(visitor && { id: visitor.id, email: "somebody-else@mail.test" });
  vi.mocked(findVisitor).mockResolvedValue(visitor);
}

async function openPage(): Promise<TeacherPageData> {
  const link = await loadTeacherLink(TOKEN);
  if (link?.state !== "turned_in") throw new Error(`There is no page: ${JSON.stringify(link)}`);
  return link.page;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(loadSubmissionByToken).mockResolvedValue(submission());
  vi.mocked(findTurnedInProject).mockResolvedValue({
    name: "Dust Bowl",
    className: "US History",
    dueDate: "2027-01-15",
    isDemo: false,
  });
  vi.mocked(loadPeopleNames).mockResolvedValue(NAMES);
  vi.mocked(listUploads).mockResolvedValue([]);
  vi.mocked(listConfirmations).mockResolvedValue([]);
  vi.mocked(listReportComments).mockResolvedValue([]);
  signedInAs(null);
});

describe("isTeacher", () => {
  const real = { isDemo: false };
  const demo = { isDemo: true };
  const with_ = (overrides: Partial<Visitor>) => ({ ...ortiz, ...overrides });

  it.each<[string, Visitor | null, { isDemo: boolean }, Submission, boolean]>([
    ["the address the group typed in", ortiz, real, submission(), true],
    ["the same address in capitals", with_({ schoolEmail: "Ortiz@School.TEST" }), real, submission(), true],
    ["capitals and spaces typed by the group", ortiz, real, submission({ teacherEmail: " ORTIZ@school.test " }), true],
    ["another address", with_({ schoolEmail: "zoe@school.test" }), real, submission(), false],
    ["a project without a teacher’s address", ortiz, real, submission({ teacherEmail: null }), false],
    ["two empty addresses", with_({ schoolEmail: "" }), real, submission({ teacherEmail: "" }), false],
    ["two addresses of only spaces", with_({ schoolEmail: " " }), real, submission({ teacherEmail: "  " }), false],
    ["someone in the group who typed in their own", with_({ id: "leo" }), real, submission(), false],
    ["a real account on a demo project", ortiz, demo, submission(), false],
    ["a demo account on a real project", with_({ isDemo: true }), real, submission(), false],
    ["a demo account on a demo project", with_({ isDemo: true, schoolEmail: "visitor@demo.test" }), demo, submission(), true],
    ["a demo account in the demo group", with_({ isDemo: true, id: "leo" }), demo, submission({ teacherEmail: null }), true],
    ["somebody who isn’t signed in", null, real, submission(), false],
    ["somebody who isn’t signed in, on a demo project", null, demo, submission(), false],
    ["a project that was taken back", ortiz, real, takenBack(), false],
    ["a demo project that was taken back", with_({ isDemo: true }), demo, takenBack(), false],
  ])("%s", (_, visitor, project, turnedIn, expected) => {
    expect(isTeacher(visitor, project, turnedIn)).toBe(expected);
  });
});

describe("loadTeacherLink", () => {
  it.each([
    ["nothing", ""],
    ["too short", "abc"],
    ["too long", "a".repeat(101)],
    ["with a space", `${TOKEN.slice(1)} `],
    ["encoded", `${TOKEN}%2F`],
    ["with a quote", `${TOKEN}'`],
  ])("never asks the database about a token that can’t be right: %s", async (_, token) => {
    await expect(loadTeacherLink(token)).resolves.toBeNull();
    expect(loadSubmissionByToken).not.toHaveBeenCalled();
  });

  it("has no page for a token nobody made", async () => {
    vi.mocked(loadSubmissionByToken).mockResolvedValue(null);
    await expect(loadTeacherLink(TOKEN)).resolves.toBeNull();
  });

  it("has no page when the project is being deleted", async () => {
    vi.mocked(findTurnedInProject).mockResolvedValue(null);
    await expect(loadTeacherLink(TOKEN)).resolves.toBeNull();
  });

  it("only tells the name of a project that was taken back, also to the teacher", async () => {
    vi.mocked(loadSubmissionByToken).mockResolvedValue(takenBack());
    signedInAs(ortiz);
    await expect(loadTeacherLink(TOKEN)).resolves.toEqual({ state: "taken_back", projectName: "Dust Bowl" });
  });

  it("shows a stranger what the link may show, and where the teacher signs in", async () => {
    const page = await openPage();
    expect(page).toMatchObject({
      projectName: "Dust Bowl",
      className: "US History",
      turnedInAt: "2027-01-15T20:02:00+00:00",
      leftOpen: ["1 of 8 tasks wasn’t done, and nobody had it."],
      viewer: "link",
      signIn: { href: `/auth/google?next=%2Ft%2F${TOKEN}`, otherAccount: false },
    });
    expect(page.report.people.map(({ share }) => share)).toEqual([38, 28, 24, 10]);
    expect(page.report.details).toEqual([]);
    expect(page.timeline.rows.map(({ person }) => person)).toEqual([null]);
  });

  it("shows the teacher everyone’s details and days", async () => {
    signedInAs(ortiz);
    const page = await openPage();
    expect(page).toMatchObject({ viewer: "teacher", signIn: null, isDemo: false });
    expect(page.report.details.map(({ id }) => id)).toEqual(["maya", "leo", "sam", "alex"]);
    expect(page.timeline.rows.map(({ person }) => person?.shortName)).toEqual(["Maya", "Leo", "Sam", "Alex"]);
  });

  it("asks somebody who is signed in with another account to switch", async () => {
    signedInAs({ ...ortiz, id: "zoe", schoolEmail: "zoe@school.test" });
    const page = await openPage();
    expect(page.viewer).toBe("link");
    expect(page.report.details).toEqual([]);
    expect(page.signIn?.otherAccount).toBe(true);
  });

  it("goes by the address of the account, not by the one in the session", async () => {
    vi.mocked(getSessionUser).mockResolvedValue({ id: "zoe", email: "ortiz@school.test" });
    vi.mocked(findVisitor).mockResolvedValue({ id: "zoe", schoolEmail: "zoe@school.test", isDemo: false });
    expect((await openPage()).viewer).toBe("link");
    expect(findVisitor).toHaveBeenCalledWith("zoe");
  });

  it("doesn’t ask anybody to sign in when that wouldn’t show more", async () => {
    vi.mocked(loadSubmissionByToken).mockResolvedValue(submission({ teacherEmail: null }));
    expect((await openPage()).signIn).toBeNull();

    vi.mocked(loadSubmissionByToken).mockResolvedValue(submission());
    vi.mocked(findTurnedInProject).mockResolvedValue({ name: "Demo", className: null, dueDate: null, isDemo: true });
    expect((await openPage()).signIn).toBeNull();
  });

  it("shows a demo visitor the teacher’s version of a demo project", async () => {
    vi.mocked(findTurnedInProject).mockResolvedValue({ name: "Demo", className: null, dueDate: null, isDemo: true });
    signedInAs({ id: "visitor", schoolEmail: "visitor@demo.test", isDemo: true });
    const page = await openPage();
    expect(page).toMatchObject({ viewer: "teacher", isDemo: true });
    expect(page.report.details).toHaveLength(4);
  });

  it("links to the PDFs, and says why one is missing", async () => {
    expect((await openPage()).files).toEqual([
      { id: "essay", title: "History essay", kind: "document", problem: null, href: `/t/${TOKEN}/files/essay` },
      { id: "slides", title: "Slides", kind: "presentation", problem: "Google couldn’t open this file.", href: null },
    ]);
  });

  it("puts no address, project id or place of a stored file into the page", async () => {
    for (const visitor of [null, ortiz]) {
      signedInAs(visitor);
      const page = JSON.stringify(await openPage());
      expect(page).not.toContain("@");
      expect(page).not.toContain(PROJECT);
      expect(page).not.toContain("stored-essay");
    }
  });

  it("shows what the group said", async () => {
    vi.mocked(listConfirmations).mockResolvedValue([
      { userId: "leo", shares: { maya: 38, leo: 28, sam: 24, alex: 10 } },
    ]);
    vi.mocked(listReportComments).mockResolvedValue([
      { id: "c1", userId: "alex", body: "I made the poster on paper.", createdAt: "2027-01-15T18:00:00+00:00" },
    ]);
    const { answers } = await openPage();
    expect(answers).toMatchObject({ isOpen: false, rating: null });
    expect(answers.answers.map(({ name, confirmed, commented }) => [name, confirmed, commented])).toEqual([
      ["Maya Patel", "no", false],
      ["Leo Kim", "yes", false],
      ["Sam Ortiz", "no", false],
      ["Alex Chen", "no", true],
    ]);
    expect(answers.comments).toMatchObject([{ name: "Alex Chen", index: 3, body: "I made the poster on paper." }]);
  });

  it("still works after someone deleted their account", async () => {
    vi.mocked(loadPeopleNames).mockResolvedValue(new Map([...NAMES].filter(([id]) => id !== "leo")));
    vi.mocked(listReportComments).mockResolvedValue([
      { id: "c1", userId: null, body: "I made the poster on paper.", createdAt: "2027-01-15T18:00:00+00:00" },
    ]);
    signedInAs(ortiz);
    const { report, timeline, answers } = await openPage();
    expect(report.people[1]).toMatchObject({ name: "Former member", share: 28 });
    expect(timeline.rows[1].person?.name).toBe("Former member");
    // Their "looks right" is gone with the account, so nothing is said about it.
    expect(answers.answers.map(({ name }) => name)).toEqual(["Maya Patel", "Sam Ortiz", "Alex Chen"]);
    expect(answers.comments[0]).toMatchObject({ name: "Former member", index: -1 });
  });
});
