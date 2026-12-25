import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  findProjectAccess,
  listFilesLinkedBy,
  listFilesWithHistory,
  listFileTracking,
  listLinkedFiles,
  type FileTracking,
  type LinkedFile,
} from "@/backend/files/queries";
import type { ProjectStatus } from "@/backend/projects/queries";
import { findTaskProject } from "@/backend/tasks/queries";
import { listTogetherTags } from "@/backend/together/queries";
import { listUploads, type Upload } from "@/backend/uploads/queries";
import { requireUser } from "@/middle/auth/session";
import { demoFileId } from "@/middle/demo/fileIds";
import { loadDriveView } from "@/middle/google/driveConnection";
import { mimeTypeFor } from "./rules";
import { loadFilesPage, loadOwnFiles } from "./service";

vi.mock("@/backend/files/queries");
vi.mock("@/backend/tasks/queries");
vi.mock("@/backend/together/queries");
vi.mock("@/backend/uploads/queries");
vi.mock("@/backend/supabase/admin", () => ({ createSupabaseAdminClient: vi.fn() }));
vi.mock("@/backend/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@/middle/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/middle/google/driveConnection", () => ({ loadDriveView: vi.fn() }));

const PROJECT = "5e8b1c1e-3f1d-4d4f-9a53-0f3a1f0b9c11";
const longAgo = "2026-12-01T12:00:00Z";

function file(id: string, linkedBy: string | null, linkedByName: string | null = null): LinkedFile {
  const mimeType = mimeTypeFor("document");
  return { id, externalId: `drive-${id}`, title: id, mimeType, linkedBy, linkedByName, linkedAt: longAgo };
}

function tracked(gaps: FileTracking["gaps"] = []): FileTracking {
  return { lastCheckedAt: new Date().toISOString(), openGapReason: null, gaps };
}

function projectIs(status: ProjectStatus, isDemo = false) {
  vi.mocked(findProjectAccess).mockResolvedValue({
    projectId: PROJECT,
    projectName: "Rivers",
    status,
    isMember: true,
    isCreator: false,
    memberIds: ["sam", "maya"],
    isDemo,
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(requireUser).mockResolvedValue({ id: "sam" } as Awaited<ReturnType<typeof requireUser>>);
  projectIs("active");
  vi.mocked(listLinkedFiles).mockResolvedValue([
    file("mine", "sam"),
    file("hers", "maya", "Maya"),
    file("leftover", "lee", "Lee"),
  ]);
  vi.mocked(listFileTracking).mockResolvedValue(
    new Map([
      ["mine", tracked()],
      ["hers", tracked([{ from: longAgo, to: null, reason: "google_disconnected", userId: "maya" }])],
      ["leftover", tracked([{ from: longAgo, to: "2026-12-02T12:00:00Z", reason: "checks_paused", userId: null }])],
    ]),
  );
  vi.mocked(listFilesWithHistory).mockResolvedValue(new Set());
  vi.mocked(loadDriveView).mockResolvedValue({ connected: false });
  vi.mocked(listUploads).mockResolvedValue([]);
  vi.mocked(listTogetherTags).mockResolvedValue([]);
  vi.mocked(findTaskProject).mockResolvedValue({
    members: [
      { userId: "maya", name: "Maya Lopez" },
      { userId: "sam", name: "Sam Reed" },
    ],
  } as Awaited<ReturnType<typeof findTaskProject>>);
});

describe("loadFilesPage", () => {
  it("shows whose uploads they are, also after somebody left", async () => {
    const upload = (id: string, userId: string) => ({ id, userId, title: id, mimeType: "image/png" }) as Upload;
    vi.mocked(listUploads).mockResolvedValue([upload("poster", "sam"), upload("notes", "lee")]);
    const page = await loadFilesPage(PROJECT);
    expect(page?.uploads).toMatchObject([
      { name: "Sam Reed", index: 1, isViewer: true, isPicture: true, href: `/projects/${PROJECT}/files/uploads/poster` },
      { name: "Former member", index: -1, isViewer: false },
    ]);
    expect(page?.teammates).toEqual([{ userId: "maya", name: "Maya" }]);
  });

  it("puts files that need someone first and says who linked each one", async () => {
    const files = (await loadFilesPage(PROJECT))?.files ?? [];
    expect(files.map(({ id, linker, status }) => [id, linker, status?.tone])).toEqual([
      ["hers", { who: "teammate", name: "Maya" }, "problem"],
      ["mine", { who: "viewer" }, "ok"],
      ["leftover", { who: "former member" }, "ok"],
    ]);
    expect(files.map((item) => item.pastGaps.length)).toEqual([0, 0, 1]);
  });

  it("offers unlinking to the person who linked the file, unless it has a record", async () => {
    const unlinkOptions = async () =>
      Object.fromEntries(((await loadFilesPage(PROJECT))?.files ?? []).map((item) => [item.id, item.unlink]));

    expect(await unlinkOptions()).toEqual({ mine: "possible", hers: null, leftover: null });
    vi.mocked(listFilesWithHistory).mockResolvedValue(new Set(["mine"]));
    expect(await unlinkOptions()).toEqual({ mine: "has_history", hers: null, leftover: null });
  });

  it("offers nothing and says nothing about checks once the project is turned in", async () => {
    projectIs("submitted");
    const files = (await loadFilesPage(PROJECT))?.files ?? [];
    expect(files.map(({ id, status, unlink }) => ({ id, status, unlink }))).toEqual([
      { id: "mine", status: null, unlink: null },
      { id: "hers", status: null, unlink: null },
      { id: "leftover", status: null, unlink: null },
    ]);
  });

  it("still tells when a file wasn't tracked, also when that never ended", async () => {
    projectIs("submitted");
    const files = (await loadFilesPage(PROJECT))?.files ?? [];
    expect(files.map((item) => item.pastGaps.map((gap) => gap.text))).toEqual([
      [],
      ["Since Dec 1, 7:00 AM: Google Drive was disconnected"],
      ["Dec 1, 7:00 AM to Dec 2, 7:00 AM: GroupSplit wasn’t running"],
    ]);
  });

  it("tells the page when the project is made up", async () => {
    expect((await loadFilesPage(PROJECT))?.isDemo).toBe(false);
    projectIs("active", true);
    expect((await loadFilesPage(PROJECT))?.isDemo).toBe(true);
  });

  it("has no address for a file of a demo, and says that it is made up", async () => {
    const demoFile = { ...file("essay", "maya", "Maya"), externalId: demoFileId("286fdbec-4f90-4160-97ff-58e13907319c") };
    vi.mocked(listLinkedFiles).mockResolvedValue([demoFile, file("mine", "sam")]);
    const files = (await loadFilesPage(PROJECT))?.files ?? [];
    expect(files.map(({ openUrl, status }) => [openUrl, status?.tone])).toEqual([
      [null, "demo"],
      ["https://docs.google.com/document/d/drive-mine/edit", "ok"],
    ]);
  });

  it("still opens when the history check fails", async () => {
    vi.mocked(listFilesWithHistory).mockRejectedValue(new Error("database is down"));
    expect((await loadFilesPage(PROJECT))?.files).toHaveLength(3);
  });

  it("treats outsiders and made-up addresses the same, and looks nothing else up", async () => {
    vi.mocked(findProjectAccess).mockResolvedValue(null);
    expect(await loadFilesPage(PROJECT)).toBeNull();
    expect(await loadFilesPage("not-an-id")).toBeNull();
    expect(listLinkedFiles).not.toHaveBeenCalled();
    expect(listFilesWithHistory).not.toHaveBeenCalled();
  });
});

describe("loadOwnFiles", () => {
  it("links each file to its project, and gives null when loading fails", async () => {
    vi.mocked(listFilesLinkedBy).mockResolvedValueOnce([
      { id: "a", title: null, projectId: PROJECT, projectName: "Rivers", projectStatus: "active" },
    ]);
    expect(await loadOwnFiles("sam")).toEqual([
      { id: "a", title: "Untitled file", projectName: "Rivers", href: `/projects/${PROJECT}/files` },
    ]);
    vi.mocked(listFilesLinkedBy).mockRejectedValueOnce(new Error("database is down"));
    expect(await loadOwnFiles("sam")).toBeNull();
  });

  it("leaves out the files of projects that are turned in or archived", async () => {
    const fileIn = (projectStatus: ProjectStatus) => ({
      id: projectStatus,
      title: "Essay",
      projectId: PROJECT,
      projectName: "Rivers",
      projectStatus,
    });
    vi.mocked(listFilesLinkedBy).mockResolvedValueOnce([fileIn("submitted"), fileIn("active"), fileIn("archived")]);
    expect((await loadOwnFiles("sam"))?.map((file) => file.id)).toEqual(["active"]);
  });
});
