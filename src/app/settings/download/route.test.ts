import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadMyData } from "@/middle/account/service";
import { getSessionUser } from "@/middle/auth/session";
import { POST } from "./route";

vi.mock("@/middle/account/service");
vi.mock("@/middle/auth/session");

const MAYA = { id: "maya-id", email: "maya@mail.test" };

const post = (origin?: string) =>
  POST(
    new NextRequest("https://site.test/settings/download", {
      method: "POST",
      headers: origin ? { origin } : {},
    }),
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.mocked(getSessionUser).mockResolvedValue(MAYA);
  vi.mocked(loadMyData).mockResolvedValue({ about: "Your data" } as never);
});

describe("POST /settings/download", () => {
  it("sends a readable file that nothing may keep a copy of", async () => {
    const response = await post("https://site.test");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="groupsplit-my-data.json"');
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).toBe('{\n  "about": "Your data"\n}');
    expect(loadMyData).toHaveBeenCalledWith(MAYA);
  });

  it.each(["https://evil.test", undefined])("refuses a request from %s", async (origin) => {
    const response = await post(origin);
    expect(response.status).toBe(403);
    expect(loadMyData).not.toHaveBeenCalled();
  });

  it("asks a signed-out visitor to sign in", async () => {
    vi.mocked(getSessionUser).mockResolvedValue(null);
    const response = await post("https://site.test");
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://site.test/signin?next=%2Fsettings");
  });

  it("goes back to the page with a message when reading fails", async () => {
    vi.mocked(loadMyData).mockRejectedValue(new Error("secret detail"));
    const response = await post("https://site.test");
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://site.test/settings?download=failed");
  });
});
