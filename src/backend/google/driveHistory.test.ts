import { afterEach, describe, expect, it, vi } from "vitest";
import { getTrackedFileInfo, readFileText } from "./driveHistory";

const DOC = "application/vnd.google-apps.document";
const SLIDES = "application/vnd.google-apps.presentation";

// Stands in for Google, so no test ever reaches the real one.
function answerWith(status: number, body: unknown) {
  const fakeFetch = vi.fn<typeof fetch>(
    async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status }),
  );
  vi.stubGlobal("fetch", fakeFetch);
  return fakeFetch;
}

function askedAddress(google: ReturnType<typeof answerWith>): URL {
  expect(google).toHaveBeenCalledTimes(1);
  return new URL(String(google.mock.calls[0][0]));
}

afterEach(() => vi.unstubAllGlobals());

describe("readFileText", () => {
  it("reads a Doc with its suggestions in the text, so they count for who made them", async () => {
    const google = answerWith(200, {
      tabs: [{ documentTab: { body: { content: [{ paragraph: { elements: [{ textRun: { content: "Hello\n" } }] } }] } } }],
    });
    expect(await readFileText("token-1", "doc/1", DOC)).toBe("Hello");

    const url = askedAddress(google);
    expect(url.origin + url.pathname).toBe("https://docs.googleapis.com/v1/documents/doc%2F1");
    expect(url.searchParams.get("suggestionsViewMode")).toBe("PREVIEW_SUGGESTIONS_ACCEPTED");
    expect(url.searchParams.get("includeTabsContent")).toBe("true");
  });

  it("asks Drive for the plain text of Slides", async () => {
    const google = answerWith(200, "Slide 1\r\nNotes");
    expect(await readFileText("token-1", "deck", SLIDES)).toBe("Slide 1\r\nNotes");

    const url = askedAddress(google);
    expect(url.origin + url.pathname).toBe("https://www.googleapis.com/drive/v3/files/deck/export");
    expect(url.searchParams.get("mimeType")).toBe("text/plain");
  });

  it("passes on what Google said when it refuses", async () => {
    answerWith(403, { error: { errors: [{ reason: "exportSizeLimitExceeded" }] } });
    await expect(readFileText("token-1", "deck", SLIDES)).rejects.toMatchObject({
      status: 403,
      reason: "exportSizeLimitExceeded",
    });

    // The Docs API words its errors differently, without a list of reasons.
    answerWith(429, { error: { code: 429, status: "RESOURCE_EXHAUSTED" } });
    await expect(readFileText("token-1", "doc", DOC)).rejects.toMatchObject({ status: 429, reason: undefined });
  });
});

describe("getTrackedFileInfo", () => {
  it("says what kind of file it is, so its text is read the right way", async () => {
    answerWith(200, { name: "Poster", mimeType: SLIDES, modifiedTime: "2027-01-10T10:02:00Z" });
    expect(await getTrackedFileInfo("token-1", "deck")).toEqual({
      title: "Poster",
      mimeType: SLIDES,
      modifiedAt: "2027-01-10T10:02:00Z",
      trashed: false,
    });
  });
});
