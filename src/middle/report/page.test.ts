import { beforeEach, describe, expect, it, vi } from "vitest";
import { isRatingOn, listConfirmations, listReportComments, loadMyRatings } from "@/backend/report/input";
import { loadPeopleNames } from "@/backend/report/names";
import { loadSubmission, type Submission } from "@/backend/submission/store";
import { findTaskProject, type TaskProject } from "@/backend/tasks/queries";
import { requireUser } from "@/middle/auth/session";
import { loadReportPage } from "./page";
import { currentReport } from "./service";
import { storedReport } from "./testData";

vi.mock("@/backend/report/input");
vi.mock("@/backend/report/names");
vi.mock("@/backend/submission/store");
vi.mock("@/backend/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@/backend/tasks/queries");
vi.mock("@/middle/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("./service");

const PROJECT = "5e8b1c1e-3f1d-4d4f-9a53-0f3a1f0b9c11";
const NAMES = { maya: "Maya Chen", leo: "Leo Park", sam: "Sam Rivera", alex: "Alex Kim" };

const project: TaskProject = {
  id: PROJECT,
  name: "Dust Bowl",
  status: "active",
  creatorId: "maya",
  dueDate: null,
  members: Object.entries(NAMES).map(([userId, name]) => ({ userId, name })),
};
const submission: Submission = {
  projectId: PROJECT,
  report: { ...storedReport({ madeAt: "2027-01-15T21:00:00.000Z" }), openChecks: [] },
  files: [],
  token: "the-token",
  teacherEmail: null,
  submittedAt: "2027-01-15T21:00:01.000Z",
  submittedBy: "leo",
  takenBackAt: null,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(requireUser).mockResolvedValue({ id: "maya", email: "maya@school.test" });
  vi.mocked(findTaskProject).mockResolvedValue(project);
  vi.mocked(loadPeopleNames).mockResolvedValue(new Map(Object.entries(NAMES)));
  vi.mocked(currentReport).mockResolvedValue(storedReport());
  vi.mocked(isRatingOn).mockResolvedValue(true);
  vi.mocked(loadMyRatings).mockResolvedValue({});
  vi.mocked(listConfirmations).mockResolvedValue([]);
  vi.mocked(listReportComments).mockResolvedValue([]);
});

describe("loadReportPage", () => {
  it("treats outsiders and made-up addresses the same, and looks nothing else up", async () => {
    expect(await loadReportPage("not-an-id")).toBeNull();
    expect(findTaskProject).not.toHaveBeenCalled();

    vi.mocked(requireUser).mockResolvedValue({ id: "zoe", email: "zoe@school.test" });
    expect(await loadReportPage(PROJECT)).toBeNull();
    vi.mocked(findTaskProject).mockResolvedValue(null);
    expect(await loadReportPage(PROJECT)).toBeNull();

    expect(currentReport).not.toHaveBeenCalled();
    expect(loadSubmission).not.toHaveBeenCalled();
    expect(listReportComments).not.toHaveBeenCalled();
  });

  it("shows an open project with the newest numbers and all three forms", async () => {
    const page = await loadReportPage(PROJECT);
    expect(page).toMatchObject({ projectId: PROJECT, projectName: "Dust Bowl", turnedInAt: null });
    expect(page?.view?.people.map(({ shortName, share }) => [shortName, share])).toEqual([
      ["Maya", 38],
      ["Leo", 28],
      ["Sam", 24],
      ["Alex", 10],
    ]);
    expect(page?.input).toMatchObject({ isOpen: true, percents: { maya: 38, leo: 28, sam: 24, alex: 10 } });
    expect(page?.input.rating?.teammates.map(({ name }) => name)).toEqual(["Leo Park", "Sam Rivera", "Alex Kim"]);
    expect(loadSubmission).not.toHaveBeenCalled();
  });

  it("shows only the visitor’s own details", async () => {
    vi.mocked(requireUser).mockResolvedValue({ id: "alex", email: "alex@school.test" });
    const page = await loadReportPage(PROJECT);
    expect(page?.view?.details.map(({ id }) => id)).toEqual(["alex"]);
    // Maya deleted some of Leo's words. That is between her and the teacher.
    expect(JSON.stringify(page)).not.toContain("deleted_others");
  });

  it("still opens with its forms when the report can’t be worked out", async () => {
    vi.mocked(currentReport).mockRejectedValue(new Error("The scoring answered with status 500"));
    const page = await loadReportPage(PROJECT);
    expect(page).toMatchObject({ projectName: "Dust Bowl", turnedInAt: null, view: null });
    expect(page?.input).toMatchObject({ isOpen: true, percents: null });
    expect(page?.input.rating?.raters).toBeNull();
    expect(page?.input.answers.map(({ name }) => name)).toEqual(Object.values(NAMES));
  });
});

describe("a project that is turned in", () => {
  beforeEach(() => {
    vi.mocked(findTaskProject).mockResolvedValue({ ...project, status: "submitted" });
    vi.mocked(loadSubmission).mockResolvedValue(submission);
  });

  it("keeps the report it was turned in with, and nobody can rate any more", async () => {
    const page = await loadReportPage(PROJECT);
    expect(page?.turnedInAt).toBe("2027-01-15T21:00:01.000Z");
    expect(page?.view?.madeAt).toBe("2027-01-15T21:00:00.000Z");
    expect(page?.input).toMatchObject({ isOpen: false, rating: null });
    expect(currentReport).not.toHaveBeenCalled();
  });

  it("keeps everyone’s place, and so their colour, when someone leaves", async () => {
    const members = project.members.filter(({ userId }) => userId !== "leo");
    vi.mocked(findTaskProject).mockResolvedValue({ ...project, status: "submitted", members });
    const page = await loadReportPage(PROJECT);
    expect(page?.input.answers.map(({ name, index }) => [name, index])).toEqual([
      ["Maya Chen", 0],
      ["Leo Park", 1],
      ["Sam Rivera", 2],
      ["Alex Kim", 3],
    ]);
  });

  it("doesn’t say that someone who deleted their account gave no answer", async () => {
    vi.mocked(loadPeopleNames).mockResolvedValue(new Map(Object.entries(NAMES).filter(([id]) => id !== "leo")));
    const page = await loadReportPage(PROJECT);
    expect(page?.view?.people[1]).toMatchObject({ name: "Former member", index: 1 });
    expect(page?.input.answers.map(({ name }) => name)).toEqual(["Maya Chen", "Sam Rivera", "Alex Kim"]);
  });

  it("shows the newest report when the frozen one was given back", async () => {
    vi.mocked(loadSubmission).mockResolvedValue({ ...submission, takenBackAt: "2027-01-16T15:00:00Z" });
    const page = await loadReportPage(PROJECT);
    expect(page?.turnedInAt).toBeNull();
    expect(page?.view?.madeAt).toBe(storedReport().madeAt);
  });
});
