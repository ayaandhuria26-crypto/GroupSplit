import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { pdfDownloadUrl } from "@/middle/submission/download";
import { GET } from "./route";

vi.mock("@/middle/submission/download");

const open = (token = "the-token", address = "https://site.test/t/the-token/files/essay") =>
  GET(new NextRequest(address), { params: Promise.resolve({ token, fileId: "essay" }) });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("GET /t/<token>/files/<fileId>", () => {
  it("sends the visitor to the file, and nothing may keep that address", async () => {
    vi.mocked(pdfDownloadUrl).mockResolvedValue("https://files.test/essay?key=one-minute");
    const response = await open();
    expect(pdfDownloadUrl).toHaveBeenCalledWith("the-token", "essay", true);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://files.test/essay?key=one-minute");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("lets the browser show the file when it is only opened", async () => {
    await open("the-token", "https://site.test/t/the-token/files/essay?open");
    expect(pdfDownloadUrl).toHaveBeenCalledWith("the-token", "essay", false);
  });

  it("goes back to the teacher’s page when there is nothing to open", async () => {
    vi.mocked(pdfDownloadUrl).mockResolvedValue(null);
    const response = await open();
    expect(response.headers.get("location")).toBe("https://site.test/t/the-token?download=failed#files");
  });

  it("does the same when the storage is down", async () => {
    vi.mocked(pdfDownloadUrl).mockRejectedValue(new Error("no storage"));
    const response = await open();
    expect(response.headers.get("location")).toBe("https://site.test/t/the-token?download=failed#files");
  });

  it.each(["//evil.test", "/\\evil.test", "https://evil.test"])("never leaves this site for a token like %s", async (token) => {
    vi.mocked(pdfDownloadUrl).mockResolvedValue(null);
    const response = await open(token);
    expect(new URL(response.headers.get("location") ?? "").origin).toBe("https://site.test");
  });
});
