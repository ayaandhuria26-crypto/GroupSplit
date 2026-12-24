import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteAuthUser, deleteProjects, forgetEditorEmail, listStoredFileIds } from "@/backend/account/deletion";
import { TokenDecryptError } from "@/backend/crypto/tokenCipher";
import { revokeToken } from "@/backend/google/oauth";
import { deleteGoogleTokens, loadGoogleTokens } from "@/backend/google/tokenStore";
import { listProjectFileIds } from "@/backend/projects/settings";
import { removeStoredFile } from "@/backend/storage/files";
import { deleteAccount } from "./deleteAccount";
import { loadSoloProjects } from "./service";

vi.mock("@/backend/account/deletion");
vi.mock("@/backend/google/oauth");
vi.mock("@/backend/google/tokenStore");
vi.mock("@/backend/projects/settings");
vi.mock("@/backend/storage/files");
vi.mock("./service");

const MAYA = { id: "maya-id", email: "maya@mail.test" };
const TOKENS = { accessToken: "short-key", refreshToken: "long-key", expiresAt: new Date(0), scopes: [] };

// Every fake writes down what it was asked to delete, in order.
let done: string[];

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  done = [];

  vi.mocked(loadGoogleTokens).mockResolvedValue(TOKENS);
  vi.mocked(revokeToken).mockImplementation(async (token) => void done.push(`${token} at Google`));
  vi.mocked(deleteGoogleTokens).mockImplementation(async (id) => void done.push(`our key of ${id}`));
  vi.mocked(listStoredFileIds).mockResolvedValue(["f1", "f2"]);
  vi.mocked(removeStoredFile).mockImplementation(async (id) => void done.push(`file ${id}`));
  vi.mocked(loadSoloProjects).mockResolvedValue([{ id: "p1", name: "Solo", classId: null, memberIds: [MAYA.id] }]);
  vi.mocked(listProjectFileIds).mockResolvedValue([]);
  vi.mocked(deleteProjects).mockImplementation(async (ids) => void done.push(`projects ${ids}`));
  vi.mocked(forgetEditorEmail).mockImplementation(async (email) => void done.push(`email ${email}`));
  vi.mocked(deleteAuthUser).mockImplementation(async (id) => void done.push(`account ${id}`));
});

const EVERYTHING = [
  "long-key at Google",
  "our key of maya-id",
  "file f1",
  "file f2",
  "projects p1",
  "email maya@mail.test",
  "account maya-id",
];

describe("deleteAccount", () => {
  it("takes Google access away first and deletes the account last", async () => {
    await expect(deleteAccount(MAYA)).resolves.toBeNull();
    expect(done).toEqual(EVERYTHING);
  });

  it.each([
    ["drive", () => vi.mocked(loadGoogleTokens).mockRejectedValueOnce(new Error("no")), 0],
    ["drive", () => vi.mocked(revokeToken).mockRejectedValueOnce(new Error("no")), 0],
    ["drive", () => vi.mocked(deleteGoogleTokens).mockRejectedValueOnce(new Error("no")), 1],
    ["files", () => vi.mocked(listStoredFileIds).mockRejectedValueOnce(new Error("no")), 2],
    ["projects", () => vi.mocked(loadSoloProjects).mockRejectedValueOnce(new Error("no")), 4],
    ["projects", () => vi.mocked(deleteProjects).mockRejectedValueOnce(new Error("no")), 4],
    ["edits", () => vi.mocked(forgetEditorEmail).mockRejectedValueOnce(new Error("no")), 5],
    ["account", () => vi.mocked(deleteAuthUser).mockRejectedValueOnce(new Error("no")), 6],
  ] as const)("stops when the %s step fails, and trying again finishes the job", async (step, breakIt, finished) => {
    breakIt();
    await expect(deleteAccount(MAYA)).resolves.toBe(step);
    expect(done).toEqual(EVERYTHING.slice(0, finished));

    done = [];
    await expect(deleteAccount(MAYA)).resolves.toBeNull();
    expect(done).toEqual(EVERYTHING);
  });

  it("keeps the account when one of several files can't be deleted", async () => {
    vi.mocked(removeStoredFile).mockImplementation(async (id) => {
      if (id === "f2") throw new Error("storage is down");
      done.push(`file ${id}`);
    });

    await expect(deleteAccount(MAYA)).resolves.toBe("files");
    expect(done).toEqual(["long-key at Google", "our key of maya-id", "file f1"]);
    expect(deleteAuthUser).not.toHaveBeenCalled();
  });

  it("deletes the PDFs of a project before the project itself", async () => {
    vi.mocked(listProjectFileIds).mockResolvedValue(["pdf"]);

    await expect(deleteAccount(MAYA)).resolves.toBeNull();
    expect(listProjectFileIds).toHaveBeenCalledWith("p1");
    expect(done.slice(4, 6)).toEqual(["file pdf", "projects p1"]);
  });

  it("isn't stuck on a Google key that can't be read any more", async () => {
    vi.mocked(loadGoogleTokens).mockRejectedValue(new TokenDecryptError("wrong key"));

    await expect(deleteAccount(MAYA)).resolves.toBeNull();
    expect(revokeToken).not.toHaveBeenCalled();
    expect(done).toEqual(EVERYTHING.slice(1));
  });

  it("works when there is nothing left but the account", async () => {
    vi.mocked(loadGoogleTokens).mockResolvedValue(null);
    vi.mocked(listStoredFileIds).mockResolvedValue([]);
    vi.mocked(loadSoloProjects).mockResolvedValue([]);

    await expect(deleteAccount(MAYA)).resolves.toBeNull();
    expect(deleteProjects).toHaveBeenCalledWith([]);
    expect(done.at(-1)).toBe("account maya-id");
  });
});
