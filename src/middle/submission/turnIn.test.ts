import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listFileTracking, listLinkedFiles } from "@/backend/files/queries";
import { getFreshAccessToken } from "@/backend/google/accessToken";
import { DriveApiError } from "@/backend/google/driveFiles";
import { exportPdf, hasOpenSuggestions } from "@/backend/google/driveHistory";
import { listConfirmations, listReportComments } from "@/backend/report/input";
import { loadLatestSnapshotText, loadMemberEmails, loadProjectItems } from "@/backend/snapshots/store";
import { removeStoredFile, storeFile } from "@/backend/storage/files";
import { isDemoProject } from "@/backend/submission/queries";
import { loadSubmission, saveSubmission, type Submission } from "@/backend/submission/store";
import { findTaskProject, listProjectTasks, type TaskProject } from "@/backend/tasks/queries";
import { mimeTypeFor } from "@/middle/files/rules";
import { groupPercents } from "@/middle/report/input/confirmations";
import { currentReport } from "@/middle/report/service";
import { storedReport } from "@/middle/report/testData";
import { takeLastCopy } from "@/middle/snapshots/checkFile";
import { turnIn, type TurnInRequest } from "./turnIn";

vi.mock("@/backend/files/queries");
vi.mock("@/backend/google/accessToken", async (original) => ({
  ...(await original<typeof import("@/backend/google/accessToken")>()),
  getFreshAccessToken: vi.fn(),
}));
vi.mock("@/backend/google/driveHistory");
vi.mock("@/backend/report/input");
vi.mock("@/backend/snapshots/store");
vi.mock("@/backend/storage/files");
vi.mock("@/backend/submission/queries");
vi.mock("@/backend/submission/store");
vi.mock("@/backend/tasks/queries");
vi.mock("@/middle/report/service");
vi.mock("@/middle/snapshots/checkFile", async (original) => ({
  ...(await original<typeof import("@/middle/snapshots/checkFile")>()),
  takeLastCopy: vi.fn(),
}));
vi.mock("node:timers/promises", () => ({ setTimeout: async () => {} }));

const project: TaskProject = {
  id: "project",
  name: "Dust Bowl",
  status: "active",
  creatorId: "maya",
  dueDate: null,
  members: ["maya", "leo", "sam", "alex"].map((id) => ({ userId: id, name: id[0].toUpperCase() + id.slice(1) })),
};
const request: TurnInRequest = {
  supabase: {} as SupabaseClient,
  projectId: "project",
  userId: "maya",
  teacherEmail: "",
  goAhead: [],
};
const busy = new DriveApiError("Google request failed (503)", 503, "backendError");

// What is in the site's own storage right now.
let storage: Map<string, string>;

const saved = () => vi.mocked(saveSubmission).mock.calls[0][0];
const pdfOf = (fileId: string) => saved().files.find((file) => file.id === fileId);

function linkFiles(...ids: string[]) {
  vi.mocked(loadProjectItems).mockResolvedValue(
    ids.map((id) => ({
      id,
      projectId: "project",
      fileId: `google-${id}`,
      linkedBy: "maya",
      lastSuccessAt: null,
      fileModifiedAt: null,
      contentSha256: null,
    })),
  );
  // The database gives the newest first.
  vi.mocked(listLinkedFiles).mockResolvedValue(
    ids.toReversed().map((id) => ({
      id,
      externalId: `google-${id}`,
      title: `The ${id}`,
      mimeType: mimeTypeFor(id === "slides" ? "presentation" : "document"),
      linkedBy: "maya",
      linkedByName: "Maya",
      linkedAt: "2027-01-04T15:00:00Z",
    })),
  );
  vi.mocked(listFileTracking).mockResolvedValue(
    new Map(ids.map((id) => [id, { lastCheckedAt: "2027-01-15T20:00:00Z", openGapReason: null, gaps: [] }])),
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  storage = new Map();

  vi.mocked(findTaskProject).mockResolvedValue(project);
  vi.mocked(loadMemberEmails).mockResolvedValue(new Map([["maya@school.test", "maya"]]));
  vi.mocked(isDemoProject).mockResolvedValue(false);
  linkFiles("essay", "slides");

  vi.mocked(takeLastCopy).mockResolvedValue(null);
  vi.mocked(getFreshAccessToken).mockResolvedValue({ accessToken: "token", expiresAt: new Date() });
  vi.mocked(hasOpenSuggestions).mockResolvedValue(false);
  vi.mocked(exportPdf).mockImplementation(async (_token, fileId) => new TextEncoder().encode(`PDF of ${fileId}`));
  vi.mocked(currentReport).mockResolvedValue(storedReport());

  vi.mocked(listProjectTasks).mockResolvedValue([]);
  vi.mocked(listConfirmations).mockResolvedValue([]);
  vi.mocked(listReportComments).mockResolvedValue([]);

  vi.mocked(storeFile).mockImplementation(async ({ body }) => {
    const id = `pdf-${storage.size + 1}`;
    storage.set(id, new TextDecoder().decode(body));
    return id;
  });
  vi.mocked(removeStoredFile).mockImplementation(async (id) => void storage.delete(id));
  vi.mocked(loadSubmission).mockResolvedValue(null);
  vi.mocked(saveSubmission).mockResolvedValue(true);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("turnIn", () => {
  it("freezes the report and a PDF of every file", async () => {
    expect(await turnIn({ ...request, teacherEmail: " Ortiz@School.test" })).toEqual({ outcome: "done" });

    expect(saved()).toMatchObject({ projectId: "project", userId: "maya", teacherEmail: "ortiz@school.test" });
    expect(saved().report).toMatchObject(storedReport());
    expect(saved().files).toEqual([
      // The report knows its newest name.
      { id: "essay", title: "History essay", kind: "document", storedFileId: "pdf-1", problem: null },
      { id: "slides", title: "The slides", kind: "presentation", storedFileId: "pdf-2", problem: null },
    ]);
    expect([...storage.values()]).toEqual(["PDF of google-essay", "PDF of google-slides"]);
    expect(storeFile).toHaveBeenCalledWith(expect.objectContaining({ userId: null, contentType: "application/pdf" }));
  });

  it("reads every file one last time before it makes the report", async () => {
    await turnIn(request);
    const last = (mock: { mock: { invocationCallOrder: number[] } }) => Math.max(...mock.mock.invocationCallOrder);
    expect(takeLastCopy).toHaveBeenCalledTimes(2);
    expect(last(vi.mocked(takeLastCopy))).toBeLessThan(vi.mocked(currentReport).mock.invocationCallOrder[0]);
  });

  it("gives every project its own link that nobody can guess", async () => {
    await turnIn(request);
    await turnIn(request);
    const [first, second] = vi.mocked(saveSubmission).mock.calls.map(([input]) => input.newToken);
    expect(first).toMatch(/^[\w-]{43}$/);
    expect(first).not.toBe(second);
  });

  it("writes down what was still open, for the teacher", async () => {
    vi.mocked(listConfirmations).mockResolvedValue([{ userId: "maya", shares: groupPercents(storedReport())! }]);
    await turnIn(request);
    expect(saved().report.openChecks).toEqual([
      { key: "report", text: "3 of 4 people didn’t say if the report looks right." },
    ]);
  });

  it("also works without any files", async () => {
    linkFiles();
    expect(await turnIn(request)).toEqual({ outcome: "done" });
    expect(saved().files).toEqual([]);
    expect(saved().report.openChecks.map(({ key }) => key)).toContain("files");
  });

  it("asks Google about a few files at once, not about all of them", async () => {
    linkFiles(...Array.from({ length: 12 }, (_, i) => `file${i}`));
    let running = 0;
    let most = 0;
    vi.mocked(takeLastCopy).mockImplementation(async () => {
      most = Math.max(most, ++running);
      await new Promise((resolve) => setImmediate(resolve));
      running--;
      return null;
    });
    await turnIn(request);
    expect(takeLastCopy).toHaveBeenCalledTimes(12);
    expect(most).toBe(5);
  });
});

describe("who may turn in", () => {
  it("does nothing for someone who isn’t in the group", async () => {
    expect(await turnIn({ ...request, userId: "zoe" })).toMatchObject({ outcome: "closed" });
    vi.mocked(findTaskProject).mockResolvedValue(null);
    expect(await turnIn(request)).toMatchObject({ outcome: "closed" });

    expect(loadMemberEmails).not.toHaveBeenCalled();
    expect(takeLastCopy).not.toHaveBeenCalled();
    expect(saveSubmission).not.toHaveBeenCalled();
  });

  it("says who turned it in already, and leaves Google alone", async () => {
    vi.mocked(findTaskProject).mockResolvedValue({ ...project, status: "submitted" });
    vi.mocked(loadSubmission).mockResolvedValue({ submittedBy: "leo", files: [] } as unknown as Submission);
    expect(await turnIn(request)).toEqual({ outcome: "closed", message: "Leo turned this project in before you did." });
    expect(await turnIn({ ...request, userId: "leo" })).toMatchObject({ message: "You turned this project in already." });
    expect(takeLastCopy).not.toHaveBeenCalled();
  });

  it("refuses a teacher’s address that belongs to someone in the group", async () => {
    expect(await turnIn({ ...request, teacherEmail: "MAYA@school.test" })).toMatchObject({ outcome: "bad_email" });
    expect(takeLastCopy).not.toHaveBeenCalled();
  });
});

describe("open suggestions", () => {
  beforeEach(() => {
    vi.mocked(hasOpenSuggestions).mockResolvedValue(true);
  });

  it("stop once and name the file, and nothing is made yet", async () => {
    expect(await turnIn(request)).toEqual({
      outcome: "ask",
      about: "suggestions",
      message: expect.stringContaining("“The essay” has suggestions that nobody accepted or turned down,"),
      files: [{ title: "The essay", openUrl: "https://docs.google.com/document/d/google-essay/edit" }],
    });
    // Slides can't have any.
    expect(hasOpenSuggestions).toHaveBeenCalledExactlyOnceWith("token", "google-essay");
    expect(currentReport).not.toHaveBeenCalled();
    expect(exportPdf).not.toHaveBeenCalled();
    expect(saveSubmission).not.toHaveBeenCalled();
  });

  it("don’t stop a group that wants to turn in anyway", async () => {
    expect(await turnIn({ ...request, goAhead: ["suggestions"] })).toEqual({ outcome: "done" });
    expect(hasOpenSuggestions).not.toHaveBeenCalled();
  });
});

describe("a file that Google can’t give us", () => {
  it("has no PDF when it is gone, and the rest goes on", async () => {
    vi.mocked(takeLastCopy).mockImplementation(async ({ id }) => (id === "essay" ? "file_unavailable" : null));
    expect(await turnIn(request)).toEqual({ outcome: "done" });
    expect(pdfOf("essay")).toMatchObject({
      storedFileId: null,
      problem: "There is no PDF, because this file was deleted or couldn’t be opened anymore.",
    });
    expect(pdfOf("slides")).toMatchObject({ problem: null });
    expect(exportPdf).toHaveBeenCalledTimes(1);
    expect(hasOpenSuggestions).not.toHaveBeenCalled();
  });

  it("has no PDF when it is too big for one, and the rest goes on", async () => {
    vi.mocked(exportPdf).mockImplementation(async (_token, fileId) => {
      if (fileId === "google-slides") throw new DriveApiError("Google request failed (403)", 403, "exportSizeLimitExceeded");
      return new Uint8Array();
    });
    expect(await turnIn(request)).toEqual({ outcome: "done" });
    expect(pdfOf("slides")).toMatchObject({ storedFileId: null, problem: expect.stringContaining("too big") });
    // Trying again wouldn't make it any smaller.
    expect(exportPdf).toHaveBeenCalledTimes(2);
  });
});

describe("a busy Google", () => {
  it("stops everything when a file can’t be read one last time", async () => {
    vi.mocked(takeLastCopy).mockImplementation(async ({ id }) => {
      if (id === "slides") throw busy;
      return null;
    });
    expect(await turnIn(request)).toEqual({
      outcome: "stopped",
      message:
        "Google is too busy right now to read your files one last time, so nothing was turned in. Try again in a minute.",
    });
    expect(currentReport).not.toHaveBeenCalled();
    expect(saveSubmission).not.toHaveBeenCalled();
  });

  it("gets a second chance to make a PDF", async () => {
    vi.mocked(exportPdf).mockRejectedValueOnce(busy);
    expect(await turnIn(request)).toEqual({ outcome: "done" });
    expect(saved().files.map(({ problem }) => problem)).toEqual([null, null]);
  });

  it("leaves it to the group when a PDF still doesn’t work, and keeps nothing", async () => {
    vi.mocked(exportPdf).mockImplementation(async (_token, fileId) => {
      if (fileId === "google-slides") throw busy;
      return new Uint8Array();
    });
    expect(await turnIn(request)).toMatchObject({ outcome: "ask", about: "pdfs", files: [{ title: "The slides" }] });
    expect(storeFile).toHaveBeenCalledTimes(1);
    expect(storage.size).toBe(0);
    expect(saveSubmission).not.toHaveBeenCalled();

    expect(await turnIn({ ...request, goAhead: ["pdfs"] })).toEqual({ outcome: "done" });
    expect(pdfOf("slides")).toMatchObject({
      storedFileId: null,
      problem: "There is no PDF, because Google couldn’t make one when the project was turned in.",
    });
    expect(storage.size).toBe(1);
  });
});

describe("a Google that never answers", () => {
  const never = () => new Promise<never>(() => {});

  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("is given up on before the host stops everything", async () => {
    vi.mocked(takeLastCopy).mockImplementation(never);
    const result = turnIn(request);
    await vi.advanceTimersByTimeAsync(45_000);
    expect(await result).toMatchObject({ outcome: "stopped", message: expect.stringContaining("nothing was turned in") });
  });

  it("can’t keep a group from turning in without that PDF", async () => {
    vi.mocked(exportPdf).mockImplementation((_token, fileId) =>
      fileId === "google-slides" ? never() : Promise.resolve(new Uint8Array()),
    );
    const first = turnIn(request);
    await vi.advanceTimersByTimeAsync(45_000);
    expect(await first).toMatchObject({ outcome: "ask", about: "pdfs", files: [{ title: "The slides" }] });
    expect(storage.size).toBe(0);

    const second = turnIn({ ...request, goAhead: ["pdfs"] });
    await vi.advanceTimersByTimeAsync(45_000);
    expect(await second).toEqual({ outcome: "done" });
  });
});

describe("when it doesn’t work out", () => {
  it("leaves nothing behind when a teammate was faster, and says who", async () => {
    vi.mocked(saveSubmission).mockResolvedValue(false);
    vi.mocked(loadSubmission).mockResolvedValue({ submittedBy: "leo", files: [] } as unknown as Submission);
    expect(await turnIn(request)).toEqual({ outcome: "closed", message: "Leo turned this project in before you did." });
    expect(storeFile).toHaveBeenCalledTimes(2);
    expect(storage.size).toBe(0);
  });

  it("makes no PDFs when the report can’t be worked out", async () => {
    vi.mocked(currentReport).mockRejectedValue(new Error("The scoring answered with status 500"));
    expect(await turnIn(request)).toMatchObject({
      outcome: "stopped",
      message: expect.stringContaining("The report couldn’t be worked out right now"),
    });
    expect(storeFile).not.toHaveBeenCalled();
  });

  it("leaves nothing behind when storing or saving fails halfway", async () => {
    const working = vi.mocked(storeFile).getMockImplementation()!;
    vi.mocked(storeFile).mockImplementation(async (input) => {
      if (new TextDecoder().decode(input.body).includes("slides")) throw new Error("The storage is down");
      return working(input);
    });
    expect(await turnIn(request)).toMatchObject({ outcome: "stopped" });
    expect(storage.size).toBe(0);
    expect(saveSubmission).not.toHaveBeenCalled();

    vi.mocked(storeFile).mockImplementation(working);
    vi.mocked(saveSubmission).mockRejectedValue(new Error("The database is down"));
    expect(await turnIn(request)).toMatchObject({
      outcome: "stopped",
      message: "Something went wrong on our side, so nothing was turned in. Try again in a minute.",
    });
    expect(storage.size).toBe(0);
  });

  it("keeps the PDFs when everything was saved and only the answer got lost", async () => {
    vi.mocked(saveSubmission).mockRejectedValue(new Error("fetch failed"));
    vi.mocked(loadSubmission).mockImplementation(async () => ({ files: saved().files }) as unknown as Submission);
    expect(await turnIn(request)).toEqual({ outcome: "done" });
    expect(storage.size).toBe(2);
  });
});

describe("a demo project", () => {
  it("makes the PDFs from its newest saved copies and never talks to Google", async () => {
    vi.mocked(isDemoProject).mockResolvedValue(true);
    vi.mocked(loadLatestSnapshotText).mockResolvedValue("Dust storms buried farms.");
    expect(await turnIn(request)).toEqual({ outcome: "done" });

    expect(saved().files.map(({ storedFileId }) => storedFileId)).toEqual(["pdf-1", "pdf-2"]);
    const [pdf] = storage.values();
    expect(pdf).toMatch(/^%PDF/);
    expect(pdf).toContain(Buffer.from("Dust storms buried farms.").toString("hex"));

    for (const call of [getFreshAccessToken, takeLastCopy, hasOpenSuggestions, exportPdf]) {
      expect(call).not.toHaveBeenCalled();
    }
  });
});
