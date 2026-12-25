import { redirect } from "next/navigation";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { uploadUrl, teacherUploadUrl } = vi.hoisted(() => ({ uploadUrl: vi.fn(), teacherUploadUrl: vi.fn() }));
vi.mock("@/middle/uploads/open", () => ({ uploadUrl }));
vi.mock("@/middle/submission/download", () => ({ teacherUploadUrl }));

const { GET: openAsMember } = await import("./route");
const { GET: openWithLink } = await import("@/app/t/[token]/uploads/[uploadId]/route");

const request = new NextRequest("https://site.test/anything");
const asMember = async () => openAsMember(request, { params: Promise.resolve({ id: "p1", uploadId: "u1" }) });
const withLink = async () => openWithLink(request, { params: Promise.resolve({ token: "abc", uploadId: "u1" }) });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("opening an upload", () => {
  it("sends people to the file, and lets nothing remember where that was", async () => {
    uploadUrl.mockResolvedValue("https://storage.test/file?signed=1");
    const response = await asMember();
    expect(response.headers.get("location")).toBe("https://storage.test/file?signed=1");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("goes back to the page when there is no such file", async () => {
    uploadUrl.mockResolvedValue(null);
    teacherUploadUrl.mockResolvedValue(null);
    expect((await asMember()).headers.get("location")).toBe("https://site.test/projects/p1/files");
    expect((await withLink()).headers.get("location")).toBe("https://site.test/t/abc?download=failed#files");
  });

  it("lets somebody who isn't signed in go and do that", async () => {
    uploadUrl.mockImplementation(async () => redirect("/signin"));
    await expect(asMember()).rejects.toThrow("NEXT_REDIRECT");
    expect(console.error).not.toHaveBeenCalled();
  });

  it("goes back to the page when the storage doesn't answer", async () => {
    uploadUrl.mockRejectedValue(new Error("timeout"));
    teacherUploadUrl.mockRejectedValue(new Error("timeout"));
    expect((await asMember()).headers.get("location")).toBe("https://site.test/projects/p1/files");
    expect((await withLink()).headers.get("location")).toBe("https://site.test/t/abc?download=failed#files");
  });
});
