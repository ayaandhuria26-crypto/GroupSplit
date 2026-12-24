import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isDemoPerson } from "@/backend/files/queries";
import { saveGoogleTokens } from "@/backend/google/tokenStore";
import { getSessionUser } from "@/middle/auth/session";
import { GET as finish } from "./callback/route";
import { GET as start } from "./connect/route";

vi.mock("@/backend/files/queries");
vi.mock("@/backend/google/tokenStore");
vi.mock("@/backend/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@/middle/auth/session");

const SITE = "https://site.test";
const FILES = "/projects/1/files";
// Stands for everything this server sends to Google.
const google = vi.fn();

const pressConnect = () => start(new NextRequest(`${SITE}/api/google/connect?next=${encodeURIComponent(FILES)}`));

// The way back from Google, with everything a real one has.
const comeBack = () =>
  finish(
    new NextRequest(`${SITE}/api/google/callback?code=abc&state=right`, {
      headers: { cookie: `gs_drive_oauth=${btoa(JSON.stringify({ state: "right", next: FILES }))}` },
    }),
  );

const target = (response: Response) => response.headers.get("location")?.replace(SITE, "");

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubEnv("GOOGLE_CLIENT_ID", "id");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
  vi.stubGlobal("fetch", google);
  google.mockImplementation(async () =>
    Response.json({ access_token: "a", refresh_token: "r", expires_in: 3600, scope: "https://www.googleapis.com/auth/drive.file" }),
  );
  vi.mocked(getSessionUser).mockResolvedValue({ id: "robin", email: "robin@school.test" });
  vi.mocked(isDemoPerson).mockResolvedValue(false);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("a real person", () => {
  it("is sent to Google", async () => {
    const response = await pressConnect();
    expect(target(response)).toMatch(/^https:\/\/accounts\.google\.com\//);
    expect(response.cookies.get("gs_drive_oauth")?.value).toBeTruthy();
  });

  it("comes back connected", async () => {
    expect(target(await comeBack())).toBe(FILES);
    expect(saveGoogleTokens).toHaveBeenCalledWith("robin", expect.objectContaining({ accessToken: "a" }));
  });
});

describe("a demo visitor", () => {
  beforeEach(() => vi.mocked(isDemoPerson).mockResolvedValue(true));

  it("is not sent to Google", async () => {
    const response = await pressConnect();
    expect(target(response)).toBe("/connectors?drive=demo");
    expect(response.cookies.get("gs_drive_oauth")).toBeUndefined();
  });

  it("can't finish connecting either: nothing goes to Google and nothing is saved", async () => {
    expect(target(await comeBack())).toBe(`/connectors?drive=demo&next=${encodeURIComponent(FILES)}`);
    expect(google).not.toHaveBeenCalled();
    expect(saveGoogleTokens).not.toHaveBeenCalled();
  });
});

it("connects nobody when it can't tell whether this is a demo", async () => {
  vi.mocked(isDemoPerson).mockRejectedValue(new Error("database is down"));
  expect(target(await pressConnect())).toBe("/connectors?drive=unavailable");
  expect(target(await comeBack())).toBe("/connectors?drive=unavailable");
  expect(google).not.toHaveBeenCalled();
  expect(saveGoogleTokens).not.toHaveBeenCalled();
});
