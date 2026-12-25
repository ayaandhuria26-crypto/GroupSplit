import { afterEach, describe, expect, it, vi } from "vitest";
import { exportPdf, getTrackedFileInfo, hasOpenSuggestions, readFileText } from "./driveHistory";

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

  it("reads Slides one by one", async () => {
    const slide = (content: string) => ({ pageElements: [{ shape: { text: { textElements: [{ textRun: { content } }] } } }] });
    const google = answerWith(200, { slides: [slide("Trees\n"), slide("Roofs\n")] });
    expect(await readFileText("token-1", "deck/1", SLIDES)).toBe("Trees\n\f\nRoofs");

    const url = askedAddress(google);
    expect(url.origin + url.pathname).toBe("https://slides.googleapis.com/v1/presentations/deck%2F1");
  });

  it.each([
    { errors: [{ reason: "accessNotConfigured" }] },
    { status: "PERMISSION_DENIED", details: [{ "@type": "Help" }, { reason: "SERVICE_DISABLED" }] },
  ])("asks Drive for the text of Slides while the Slides API is switched off", async (error) => {
    const google = vi.fn<typeof fetch>(async (address) =>
      String(address).startsWith("https://slides.") ? Response.json({ error }, { status: 403 }) : new Response("Trees\r\nRoofs"),
    );
    vi.stubGlobal("fetch", google);
    expect(await readFileText("token-1", "deck", SLIDES)).toBe("Trees\r\nRoofs");

    const url = new URL(String(google.mock.calls[1][0]));
    expect(url.origin + url.pathname).toBe("https://www.googleapis.com/drive/v3/files/deck/export");
    expect(url.searchParams.get("mimeType")).toBe("text/plain");
  });

  it("doesn’t switch to Drive’s text when Google only has a problem right now", async () => {
    const google = answerWith(503, { error: { status: "UNAVAILABLE" } });
    await expect(readFileText("token-1", "deck", SLIDES)).rejects.toMatchObject({ status: 503 });
    expect(google).toHaveBeenCalledTimes(1);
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

describe("hasOpenSuggestions", () => {
  const doc = (text: string) => ({
    tabs: [{ documentTab: { body: { content: [{ paragraph: { elements: [{ textRun: { content: text } }] } }] } } }],
  });

  // What the Doc says with its suggestions, and without them, for each look.
  function docThatSays(...looks: { accepted: string; turnedDown: string }[]) {
    const asked = { accepted: 0, turnedDown: 0 };
    const fakeFetch = vi.fn<typeof fetch>(async (address) => {
      const mode = new URL(String(address)).searchParams.get("suggestionsViewMode");
      const version = mode === "PREVIEW_WITHOUT_SUGGESTIONS" ? "turnedDown" : "accepted";
      return Response.json(doc(looks[asked[version]++][version]));
    });
    vi.stubGlobal("fetch", fakeFetch);
    return fakeFetch;
  }

  it("notices words that somebody only suggested", async () => {
    const said = { accepted: "Plants make sugar and oxygen.", turnedDown: "Plants make sugar." };
    docThatSays(said, said);
    expect(await hasOpenSuggestions("token-1", "doc")).toBe(true);
  });

  it("asks only twice when there are none", async () => {
    const google = docThatSays({ accepted: "Plants make sugar.", turnedDown: "Plants make sugar." });
    expect(await hasOpenSuggestions("token-1", "doc")).toBe(false);
    expect(google).toHaveBeenCalledTimes(2);
  });

  it("isn't fooled by somebody typing between the two reads", async () => {
    docThatSays({ accepted: "Plan", turnedDown: "Plants" }, { accepted: "Plants", turnedDown: "Plants" });
    expect(await hasOpenSuggestions("token-1", "doc")).toBe(false);
  });
});

describe("exportPdf", () => {
  it("asks Drive for a PDF", async () => {
    const google = answerWith(200, "%PDF-1.4");
    const pdf = await exportPdf("token-1", "deck");
    expect(new TextDecoder().decode(pdf)).toBe("%PDF-1.4");

    const url = askedAddress(google);
    expect(url.origin + url.pathname).toBe("https://www.googleapis.com/drive/v3/files/deck/export");
    expect(url.searchParams.get("mimeType")).toBe("application/pdf");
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
