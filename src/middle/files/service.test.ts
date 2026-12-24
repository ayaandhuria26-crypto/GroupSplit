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
import { requireUser } from "@/middle/auth/session";
import { loadDriveView } from "@/middle/google/driveConnection";
import { mimeTypeFor } from "./rules";
import { loadFilesPage, loadOwnFiles } from "./service";

vi.mock("@/backend/files/queries");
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

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(requireUser).mockResolvedValue({ id: "sam" } as Awaited<ReturnType<typeof requireUser>>);
  vi.mocked(findProjectAccess).mockResolvedValue({
    projectId: PROJECT,
    projectName: "Rivers",
    isMember: true,
    isCreator: false,
    memberIds: ["sam", "maya"],
  });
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
});

describe("loadFilesPage", () => {
  it("puts files that need someone first and says who linked each one", async () => {
    const files = (await loadFilesPage(PROJECT))?.files ?? [];
    expect(files.map(({ id, linker, status }) => [id, linker, status.tone])).toEqual([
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
      { id: "a", title: null, projectId: PROJECT, projectName: "Rivers" },
    ]);
    expect(await loadOwnFiles("sam")).toEqual([
      { id: "a", title: "Untitled file", projectName: "Rivers", href: `/projects/${PROJECT}/files` },
    ]);
    vi.mocked(listFilesLinkedBy).mockRejectedValueOnce(new Error("database is down"));
    expect(await loadOwnFiles("sam")).toBeNull();
  });
});
