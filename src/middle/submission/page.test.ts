import { beforeEach, describe, expect, it, vi } from "vitest";
import { findProjectClass } from "@/backend/classes/queries";
import { listFileTracking, listLinkedFiles } from "@/backend/files/queries";
import { listConfirmations, listReportComments } from "@/backend/report/input";
import { loadSubmission, type Submission } from "@/backend/submission/store";
import { findTaskProject, listProjectTasks, type TaskProject } from "@/backend/tasks/queries";
import { requireUser } from "@/middle/auth/session";
import { groupPercents } from "@/middle/report/input/confirmations";
import { currentReport } from "@/middle/report/service";
import { storedReport } from "@/middle/report/testData";
import { loadSubmitPage } from "./page";

vi.mock("@/backend/classes/queries");
vi.mock("@/backend/files/queries");
vi.mock("@/backend/report/input");
vi.mock("@/backend/submission/store");
vi.mock("@/backend/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@/backend/tasks/queries");
vi.mock("@/middle/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/middle/projects/home", () => ({ requestOrigin: async () => "https://groupsplit.test" }));
vi.mock("@/middle/report/service");

const PROJECT = "5e8b1c1e-3f1d-4d4f-9a53-0f3a1f0b9c11";
const project: TaskProject = {
  id: PROJECT,
  name: "Dust Bowl",
  status: "active",
  creatorId: "maya",
  dueDate: "2027-01-15",
  members: ["maya", "leo", "sam", "alex"].map((id) => ({ userId: id, name: id[0].toUpperCase() + id.slice(1) })),
};
const submission: Submission = {
  projectId: PROJECT,
  report: { ...storedReport(), openChecks: [{ key: "tasks", text: "1 of 6 tasks wasn’t done, and nobody had it." }] },
  files: [
    { id: "essay", title: "History essay", kind: "document", storedFileId: "pdf-1", problem: null },
    { id: "slides", title: "Slides", kind: "presentation", storedFileId: null, problem: "There is no PDF." },
  ],
  token: "the-token",
  teacherEmail: "ortiz@school.test",
  submittedAt: new Date().toISOString(),
  submittedBy: "leo",
  takenBackAt: null,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(requireUser).mockResolvedValue({ id: "maya", email: "maya@school.test" });
  vi.mocked(findTaskProject).mockResolvedValue(project);
  vi.mocked(findProjectClass).mockResolvedValue(null);
  vi.mocked(loadSubmission).mockResolvedValue(null);
  vi.mocked(currentReport).mockResolvedValue(storedReport());
  vi.mocked(listProjectTasks).mockResolvedValue([]);
  vi.mocked(listLinkedFiles).mockResolvedValue([]);
  vi.mocked(listFileTracking).mockResolvedValue(new Map());
  vi.mocked(listConfirmations).mockResolvedValue([]);
  vi.mocked(listReportComments).mockResolvedValue([]);
});

describe("loadSubmitPage", () => {
  it("treats outsiders and made-up addresses the same, and looks nothing else up", async () => {
    expect(await loadSubmitPage("not-an-id")).toBeNull();
    vi.mocked(requireUser).mockResolvedValue({ id: "zoe", email: "zoe@school.test" });
    expect(await loadSubmitPage(PROJECT)).toBeNull();
    vi.mocked(findTaskProject).mockResolvedValue(null);
    expect(await loadSubmitPage(PROJECT)).toBeNull();
    expect(loadSubmission).not.toHaveBeenCalled();
    expect(currentReport).not.toHaveBeenCalled();
  });

  it("shows the checklist while the project is open", async () => {
    vi.mocked(listConfirmations).mockResolvedValue([{ userId: "maya", shares: groupPercents(storedReport())! }]);
    const page = await loadSubmitPage(PROJECT);
    expect(page).toMatchObject({ status: "open", projectName: "Dust Bowl", takenBackAt: null, teacherEmail: null });
    expect(page?.status === "open" && page.checklist.map(({ key, isDone }) => [key, isDone])).toEqual([
      ["tasks", true],
      ["files", false],
      ["report", false],
    ]);
  });

  it("knows the due date, and the class whose teacher sees it right away", async () => {
    expect(await loadSubmitPage(PROJECT)).toMatchObject({ dueDate: "2027-01-15", schoolClass: null });
    vi.mocked(findProjectClass).mockResolvedValue({ id: "c1", name: "History 2", teacherId: "ortiz", teacherName: "Ms. Ortiz" });
    expect((await loadSubmitPage(PROJECT))?.schoolClass).toEqual({ name: "History 2", teacherName: "Ms. Ortiz" });
  });

  it("notices files that nobody can read right now", async () => {
    const file = { externalId: "drive", mimeType: null, linkedByName: null, linkedAt: "2027-01-04T15:00:00Z" };
    const gap = { from: "2027-01-10T15:00:00Z", to: null, reason: "google_disconnected" };
    const checked = { lastCheckedAt: "2027-01-09T15:00:00Z", openGapReason: null, gaps: [] };
    vi.mocked(listLinkedFiles).mockResolvedValue([
      { ...file, id: "fine", title: "Fine", linkedBy: "maya" },
      { ...file, id: "gap", title: "Disconnected", linkedBy: "leo" },
      { ...file, id: "left", title: "Left behind", linkedBy: "somebody who left" },
      { ...file, id: "again", title: "Linked again", linkedBy: "sam" },
    ]);
    vi.mocked(listFileTracking).mockResolvedValue(
      new Map([
        ["fine", checked],
        ["gap", { ...checked, gaps: [{ ...gap, userId: "leo" }] }],
        ["left", checked],
        ["again", { ...checked, gaps: [{ ...gap, userId: "leo" }] }],
      ]),
    );
    const page = await loadSubmitPage(PROJECT);
    expect(page?.status === "open" && page.checklist[1].text).toBe(
      "“Left behind” and “Disconnected” aren’t tracked right now, so their newest words and their PDFs would be missing.",
    );
  });

  it("still opens when the report can’t be worked out", async () => {
    vi.mocked(currentReport).mockRejectedValue(new Error("The scoring answered with status 500"));
    const page = await loadSubmitPage(PROJECT);
    expect(page?.status === "open" && page.checklist[2].text).toContain("can’t be worked out right now");
  });

  it("knows that the group took it back, and keeps the teacher’s address", async () => {
    vi.mocked(loadSubmission).mockResolvedValue({ ...submission, takenBackAt: "2027-01-16T15:00:00Z" });
    expect(await loadSubmitPage(PROJECT)).toMatchObject({
      status: "open",
      takenBackAt: "2027-01-16T15:00:00Z",
      teacherEmail: "ortiz@school.test",
    });
  });
});

describe("a project that is turned in", () => {
  beforeEach(() => {
    vi.mocked(findTaskProject).mockResolvedValue({ ...project, status: "submitted" });
    vi.mocked(loadSubmission).mockResolvedValue(submission);
  });

  it("shows the teacher’s link and the PDFs, and nothing else from the report", async () => {
    const page = await loadSubmitPage(PROJECT);
    expect(page).toEqual({
      projectId: PROJECT,
      projectName: "Dust Bowl",
      dueDate: "2027-01-15",
      schoolClass: null,
      status: "turned in",
      submittedAt: submission.submittedAt,
      submittedBy: "Leo",
      groupSize: 4,
      teacherEmail: "ortiz@school.test",
      teacherPath: "/t/the-token",
      teacherLink: "https://groupsplit.test/t/the-token",
      files: [
        { id: "essay", title: "History essay", kind: "document", pdfPath: "/t/the-token/files/essay", problem: null },
        { id: "slides", title: "Slides", kind: "presentation", pdfPath: null, problem: "There is no PDF." },
      ],
      openChecks: ["1 of 6 tasks wasn’t done, and nobody had it."],
      takeBackUntil: expect.any(String),
    });
    expect(currentReport).not.toHaveBeenCalled();
  });

  it("can’t be taken back after 30 days, or once it is archived", async () => {
    vi.mocked(loadSubmission).mockResolvedValue({ ...submission, submittedAt: "2026-10-01T15:00:00Z", submittedBy: "zoe" });
    expect(await loadSubmitPage(PROJECT)).toMatchObject({ takeBackUntil: null, submittedBy: null });

    vi.mocked(findTaskProject).mockResolvedValue({ ...project, status: "archived" });
    vi.mocked(loadSubmission).mockResolvedValue(submission);
    expect(await loadSubmitPage(PROJECT)).toMatchObject({ status: "turned in", takeBackUntil: null });
  });

  it("is just closed when it was archived without being turned in", async () => {
    vi.mocked(findTaskProject).mockResolvedValue({ ...project, status: "archived" });
    vi.mocked(loadSubmission).mockResolvedValue(null);
    expect(await loadSubmitPage(PROJECT)).toMatchObject({ projectName: "Dust Bowl", status: "closed" });
  });
});
