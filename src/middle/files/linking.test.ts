import { beforeEach, describe, expect, it, vi } from "vitest";
import { insertLinkedFile, takeOverLinkedFile } from "@/backend/files/queries";
import {
  getFreshAccessToken,
  GoogleNotConnectedError,
  GoogleReconnectRequiredError,
} from "@/backend/google/accessToken";
import { createDriveFile, DriveApiError, getDriveFileInfo, type DriveFileInfo } from "@/backend/google/driveFiles";
import { linkFiles, makeFile } from "./linking";
import { mimeTypeFor } from "./rules";

vi.mock("@/backend/google/accessToken", async (original) => ({
  ...(await original<typeof import("@/backend/google/accessToken")>()),
  getFreshAccessToken: vi.fn(),
}));
vi.mock("@/backend/google/driveFiles", async (original) => ({
  ...(await original<typeof import("@/backend/google/driveFiles")>()),
  getDriveFileInfo: vi.fn(),
  createDriveFile: vi.fn(),
}));
vi.mock("@/backend/files/queries");
vi.mock("@/backend/supabase/admin", () => ({ createSupabaseAdminClient: vi.fn() }));

function doc(id: string, changes: Partial<DriveFileInfo> = {}): DriveFileInfo {
  const mimeType = mimeTypeFor("document");
  return { id, name: `Doc ${id}`, mimeType, trashed: false, canEdit: true, canReadRevisions: true, ...changes };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(getFreshAccessToken).mockResolvedValue({ accessToken: "token", expiresAt: new Date() });
  vi.mocked(getDriveFileInfo).mockImplementation(async (_token, id) => doc(id));
  vi.mocked(createDriveFile).mockResolvedValue(doc("new"));
  vi.mocked(insertLinkedFile).mockResolvedValue(true);
});

describe("linkFiles", () => {
  it("links the good files and says what is wrong with each of the others", async () => {
    vi.mocked(getDriveFileInfo)
      .mockResolvedValueOnce(doc("a"))
      .mockResolvedValueOnce(doc("b", { canEdit: false }))
      .mockRejectedValueOnce(new DriveApiError("missing", 404))
      .mockRejectedValueOnce(new DriveApiError("slow down", 403, "userRateLimitExceeded"));

    expect(await linkFiles("project", "maya", ["a", "b", "c", "d"])).toEqual({
      ok: true,
      files: [
        { id: "a", title: "Doc a", problem: null },
        { id: "b", title: "Doc b", problem: "cannot_edit" },
        { id: "c", title: null, problem: "not_found" },
        { id: "d", title: null, problem: "unavailable" },
      ],
    });
    expect(insertLinkedFile).toHaveBeenCalledTimes(1);
  });

  it("takes over a file its linker can no longer track, and otherwise leaves it", async () => {
    vi.mocked(insertLinkedFile).mockResolvedValue(false);
    vi.mocked(takeOverLinkedFile).mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    expect(await linkFiles("project", "sam", ["a"])).toMatchObject({ files: [{ problem: null }] });
    expect(await linkFiles("project", "sam", ["a"])).toMatchObject({ files: [{ problem: "already_linked" }] });
  });

  it("keeps a database problem to the file it happened to", async () => {
    vi.mocked(insertLinkedFile).mockRejectedValueOnce(new Error("database is down"));
    expect(await linkFiles("project", "maya", ["a", "b"])).toMatchObject({
      files: [{ problem: "unavailable" }, { problem: null }],
    });
  });

  it("asks to connect or reconnect instead of blaming the files", async () => {
    vi.mocked(getFreshAccessToken).mockRejectedValueOnce(new GoogleNotConnectedError());
    expect(await linkFiles("project", "maya", ["a"])).toMatchObject({ ok: false, problem: "not_connected" });

    vi.mocked(getFreshAccessToken).mockRejectedValueOnce(new GoogleReconnectRequiredError("invalid_grant"));
    expect(await linkFiles("project", "maya", ["a"])).toMatchObject({ ok: false, problem: "reconnect" });

    vi.mocked(getDriveFileInfo).mockRejectedValueOnce(new DriveApiError("signed out", 401));
    expect(await linkFiles("project", "maya", ["a"])).toMatchObject({ ok: false, problem: "reconnect" });
  });
});

describe("makeFile", () => {
  const make = () => makeFile("project", "maya", "document", "Volcano poster");

  it("makes the file, links it and says where to open it", async () => {
    expect(await make()).toEqual({
      outcome: "linked",
      file: { id: "new", title: "Doc new", openUrl: "https://docs.google.com/document/d/new/edit" },
    });
    expect(createDriveFile).toHaveBeenCalledExactlyOnceWith("token", {
      name: "Volcano poster",
      mimeType: mimeTypeFor("document"),
    });
    expect(insertLinkedFile).toHaveBeenCalledExactlyOnceWith(
      undefined,
      expect.objectContaining({ projectId: "project", externalId: "new", linkedBy: "maya" }),
    );
  });

  it("hands back the file when only the linking failed, so a retry can link it instead of making another", async () => {
    vi.mocked(insertLinkedFile).mockRejectedValueOnce(new Error("database is down"));
    const first = await make();
    expect(first).toMatchObject({ outcome: "not_linked", file: { id: "new" } });

    expect(await linkFiles("project", "maya", ["new"])).toMatchObject({ files: [{ id: "new", problem: null }] });
    expect(createDriveFile).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the storage is full", new DriveApiError("full", 403, "storageQuotaExceeded"), "storage_full"],
    ["the connection has ended", new DriveApiError("signed out", 401), "reconnect"],
    ["Google says no", new DriveApiError("no", 403, "domainPolicy"), "refused"],
    ["Google is busy", new DriveApiError("slow down", 429, "rateLimitExceeded"), "unavailable"],
    ["Google has trouble", new DriveApiError("crash", 503), "no_answer"],
    ["no answer comes back", new TypeError("fetch failed"), "no_answer"],
  ])("explains it when %s", async (_when, error, problem) => {
    vi.mocked(createDriveFile).mockRejectedValueOnce(error);
    expect(await make()).toMatchObject({ outcome: "not_made", problem });
    expect(insertLinkedFile).not.toHaveBeenCalled();
  });

  it("doesn't touch Google without a connection", async () => {
    vi.mocked(getFreshAccessToken).mockRejectedValueOnce(new GoogleNotConnectedError());
    expect(await make()).toMatchObject({ outcome: "not_made", problem: "not_connected" });
    expect(createDriveFile).not.toHaveBeenCalled();
  });
});
