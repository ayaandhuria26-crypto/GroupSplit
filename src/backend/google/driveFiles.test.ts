import { afterEach, describe, expect, it, vi } from "vitest";
import { createDriveFile, DriveApiError, getDriveFileInfo } from "./driveFiles";

const DOC = "application/vnd.google-apps.document";

// Stands in for Google, so no test ever reaches the real one.
function answerWith(status: number, body: unknown) {
  const fakeFetch = vi.fn<typeof fetch>(
    async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status }),
  );
  vi.stubGlobal("fetch", fakeFetch);
  return fakeFetch;
}

const madeFile = {
  id: "new-file-id",
  name: "Volcano poster",
  mimeType: DOC,
  trashed: false,
  capabilities: { canEdit: true, canReadRevisions: true },
};

afterEach(() => vi.unstubAllGlobals());

describe("createDriveFile", () => {
  it("asks the Drive API for an empty file with this name and type, and nothing else", async () => {
    const google = answerWith(200, madeFile);
    await createDriveFile("token-1", { name: "Volcano poster", mimeType: DOC });

    expect(google).toHaveBeenCalledTimes(1);
    const [address, request] = google.mock.calls[0];
    const url = new URL(String(address));
    expect(url.origin + url.pathname).toBe("https://www.googleapis.com/drive/v3/files");
    expect(url.searchParams.get("fields")).toBe("id,name,mimeType,trashed,capabilities(canEdit,canReadRevisions)");
    expect(request?.method).toBe("POST");
    expect(request?.headers).toEqual({ Authorization: "Bearer token-1", "Content-Type": "application/json" });
    expect(JSON.parse(String(request?.body))).toEqual({ name: "Volcano poster", mimeType: DOC });
  });

  it("returns what the linking checks need to know", async () => {
    answerWith(200, madeFile);
    expect(await createDriveFile("token", { name: "Volcano poster", mimeType: DOC })).toEqual({
      id: "new-file-id",
      name: "Volcano poster",
      mimeType: DOC,
      trashed: false,
      canEdit: true,
      canReadRevisions: true,
    });
  });

  it("keeps Google's reason when it refuses", async () => {
    answerWith(403, { error: { code: 403, errors: [{ reason: "storageQuotaExceeded" }] } });
    const attempt = createDriveFile("token", { name: "Volcano poster", mimeType: DOC });
    await expect(attempt).rejects.toBeInstanceOf(DriveApiError);
    await expect(attempt).rejects.toMatchObject({ status: 403, reason: "storageQuotaExceeded" });
  });

  it("copes with an error page that isn't JSON", async () => {
    answerWith(502, "<html>Bad gateway</html>");
    await expect(createDriveFile("token", { name: "Volcano poster", mimeType: DOC })).rejects.toMatchObject({
      status: 502,
      reason: undefined,
    });
  });

  it("doesn't call a lost connection a refusal", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    const attempt = createDriveFile("token", { name: "Volcano poster", mimeType: DOC });
    await expect(attempt).rejects.toThrow("fetch failed");
    await expect(attempt).rejects.not.toBeInstanceOf(DriveApiError);
  });
});

describe("getDriveFileInfo", () => {
  it("looks up one file by its id", async () => {
    const google = answerWith(200, madeFile);
    await getDriveFileInfo("token-2", "abc/../def");

    const [address, request] = google.mock.calls[0];
    const url = new URL(String(address));
    expect(url.pathname).toBe("/drive/v3/files/abc%2F..%2Fdef");
    expect(url.searchParams.get("supportsAllDrives")).toBe("true");
    expect(request?.method).toBeUndefined();
    expect(request?.headers).toEqual({ Authorization: "Bearer token-2" });
  });

  it("treats missing permissions as no permission", async () => {
    answerWith(200, { id: "f", name: "Notes", mimeType: DOC });
    expect(await getDriveFileInfo("token", "file-id")).toMatchObject({
      trashed: false,
      canEdit: false,
      canReadRevisions: false,
    });
  });

  it("reports the status and reason of a refusal", async () => {
    answerWith(404, { error: { errors: [{ reason: "notFound" }] } });
    await expect(getDriveFileInfo("token", "file-id")).rejects.toMatchObject({ status: 404, reason: "notFound" });
  });
});
