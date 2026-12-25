import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDownloadUrl, findStoredFile } from "@/backend/storage/files";
import { loadSubmissionByToken, type Submission } from "@/backend/submission/store";
import { listUploads, type Upload } from "@/backend/uploads/queries";
import { pdfDownloadUrl, pdfName, teacherUploadUrl } from "./download";

vi.mock("@/backend/storage/files");
vi.mock("@/backend/submission/store");
vi.mock("@/backend/submission/teacherPage");
vi.mock("@/backend/uploads/queries");
vi.mock("@/backend/supabase/admin", () => ({ createSupabaseAdminClient: vi.fn() }));
vi.mock("@/middle/auth/session", () => ({ getSessionUser: vi.fn() }));

const TOKEN = "hD1LGLMZEvfjGOSdQh0bMVHuUlJfRyEZ";
const ADDRESS = "https://files.test/essay?key=one-minute";

function turnedIn(overrides: Partial<Submission> = {}) {
  vi.mocked(loadSubmissionByToken).mockResolvedValue({
    projectId: "dust-bowl",
    files: [
      { id: "essay", title: "Black Sunday: why?", kind: "document", storedFileId: "stored-essay", problem: null },
      { id: "slides", title: "Slides", kind: "presentation", storedFileId: null, problem: "Too large." },
    ],
    takenBackAt: null,
    ...overrides,
  } as Submission);
}

beforeEach(() => {
  vi.resetAllMocks();
  turnedIn();
  vi.mocked(findStoredFile).mockResolvedValue({ id: "stored-essay", projectId: "dust-bowl", userId: null });
  vi.mocked(createDownloadUrl).mockResolvedValue(ADDRESS);
});

describe("pdfDownloadUrl", () => {
  it("gives a short-lived address for a PDF of this project", async () => {
    await expect(pdfDownloadUrl(TOKEN, "essay")).resolves.toBe(ADDRESS);
    expect(createDownloadUrl).toHaveBeenCalledWith("stored-essay", "Black Sunday why.pdf");
  });

  it("can also open the PDF in the browser", async () => {
    await expect(pdfDownloadUrl(TOKEN, "essay", false)).resolves.toBe(ADDRESS);
    expect(createDownloadUrl).toHaveBeenCalledWith("stored-essay", null);
  });

  it("gives nothing for a file of another project", async () => {
    await expect(pdfDownloadUrl(TOKEN, "essay-of-another-group")).resolves.toBeNull();
    expect(findStoredFile).not.toHaveBeenCalled();
  });

  it("gives nothing when the stored file turns out to be another project’s", async () => {
    vi.mocked(findStoredFile).mockResolvedValue({ id: "stored-essay", projectId: "volcanoes", userId: null });
    await expect(pdfDownloadUrl(TOKEN, "essay")).resolves.toBeNull();
    expect(createDownloadUrl).not.toHaveBeenCalled();
  });

  it("gives nothing for a file without a PDF, or one that was removed", async () => {
    await expect(pdfDownloadUrl(TOKEN, "slides")).resolves.toBeNull();
    vi.mocked(findStoredFile).mockResolvedValue(null);
    await expect(pdfDownloadUrl(TOKEN, "essay")).resolves.toBeNull();
  });

  it("gives nothing while the project is taken back", async () => {
    turnedIn({ takenBackAt: "2027-01-16T12:00:00+00:00" });
    await expect(pdfDownloadUrl(TOKEN, "essay")).resolves.toBeNull();
    expect(findStoredFile).not.toHaveBeenCalled();
  });

  it("gives nothing for a link that doesn’t exist or can’t exist", async () => {
    await expect(pdfDownloadUrl("not-a-link", "essay")).resolves.toBeNull();
    expect(loadSubmissionByToken).not.toHaveBeenCalled();
    vi.mocked(loadSubmissionByToken).mockResolvedValue(null);
    await expect(pdfDownloadUrl(TOKEN, "essay")).resolves.toBeNull();
  });
});

describe("pdfName", () => {
  it.each([
    ["Résumé – draft 2", "Résumé – draft 2.pdf"],
    ["a/b\\c:d*e?f\"g<h>i|j", "a b c d e f g h i j.pdf"],
    ["  two\n lines ", "two lines.pdf"],
    ["???", "File.pdf"],
    ["", "File.pdf"],
    ["🌪️".repeat(80), `${"🌪️".repeat(50)}.pdf`],
  ])("turns %j into a name that every computer can save", (title, name) => {
    expect(pdfName(title)).toBe(name);
  });
});

describe("teacherUploadUrl", () => {
  const PROJECT = "5e8b1c1e-3f1d-4d4f-9a53-0f3a1f0b9c11";
  const POSTER = "0c1f6a1a-6a6e-4a59-8f5a-2f7f0d5b1a01";
  const poster = { id: POSTER, title: "Our poster", mimeType: "image/jpeg", storedFileId: "stored-poster" } as Upload;

  beforeEach(() => {
    turnedIn({ projectId: PROJECT });
    vi.mocked(listUploads).mockResolvedValue([poster]);
    vi.mocked(createDownloadUrl).mockResolvedValue(ADDRESS);
  });

  it("shows a photo, and downloads anything else", async () => {
    expect(await teacherUploadUrl(TOKEN, POSTER)).toBe(ADDRESS);
    expect(createDownloadUrl).toHaveBeenLastCalledWith("stored-poster", null);

    vi.mocked(listUploads).mockResolvedValue([{ ...poster, mimeType: "application/pdf" }]);
    await teacherUploadUrl(TOKEN, POSTER);
    expect(createDownloadUrl).toHaveBeenLastCalledWith("stored-poster", "Our poster.pdf");
  });

  it("has nothing for a wrong link, a project that was taken back, or another project’s file", async () => {
    expect(await teacherUploadUrl(TOKEN, "0c1f6a1a-6a6e-4a59-8f5a-2f7f0d5b1a02")).toBeNull();
    turnedIn({ projectId: PROJECT, takenBackAt: "2027-01-16T12:00:00+00:00" });
    expect(await teacherUploadUrl(TOKEN, POSTER)).toBeNull();
    vi.mocked(loadSubmissionByToken).mockResolvedValue(null);
    expect(await teacherUploadUrl(TOKEN, POSTER)).toBeNull();
  });
});
