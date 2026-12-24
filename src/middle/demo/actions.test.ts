import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { countDemoAccounts, countDemoTry } from "@/backend/demo/accounts";
import { getSessionUser } from "@/middle/auth/session";
import { enterDemoAction } from "./actions";
import { startDemo } from "./enter";

// Both work by throwing, like the real ones.
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not found");
  },
  redirect: (path: string) => {
    throw new Error(`go to ${path}`);
  },
}));
vi.mock("@/backend/demo/accounts");
vi.mock("@/middle/auth/session");
vi.mock("@/middle/report/page", () => ({ reportPath: (id: string) => `/projects/${id}/report` }));
vi.mock("./enter");

const PASSWORD = "three-hot-streets";

function enter(password?: string) {
  const form = new FormData();
  if (password !== undefined) form.set("password", password);
  return enterDemoAction({}, form);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("DEMO_PASSWORD", PASSWORD);
  vi.mocked(getSessionUser).mockResolvedValue(null);
  vi.mocked(countDemoTry).mockResolvedValue(1);
  vi.mocked(countDemoAccounts).mockResolvedValue(0);
  vi.mocked(startDemo).mockResolvedValue("new-project");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("enterDemoAction", () => {
  it("opens the report of a new project with the right password", async () => {
    await expect(enter(PASSWORD)).rejects.toThrow("go to /projects/new-project/report");
    expect(startDemo).toHaveBeenCalledOnce();
  });

  it("makes nothing with a wrong password, and counts the try", async () => {
    expect(await enter("three-hot-roofs")).toEqual({ error: expect.stringContaining("isn’t the demo password") });
    expect(countDemoTry).toHaveBeenCalledOnce();
    expect(startDemo).not.toHaveBeenCalled();
  });

  it("asks for a password when there is none", async () => {
    for (const nothing of [undefined, "", "  "]) expect((await enter(nothing)).error).toContain("Type the demo password");
    expect(startDemo).not.toHaveBeenCalled();
  });

  it("gives the same answer to every password after too many tries", async () => {
    vi.mocked(countDemoTry).mockResolvedValue(31);
    const right = await enter(PASSWORD);
    expect(right.error).toContain("too many tries");
    expect(await enter("three-hot-roofs")).toEqual(right);
    expect(startDemo).not.toHaveBeenCalled();

    vi.mocked(countDemoTry).mockResolvedValue(30);
    await expect(enter(PASSWORD)).rejects.toThrow("go to");
  });

  it("doesn’t let anyone in when the tries can’t be counted", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(countDemoTry).mockRejectedValue(new Error("no database"));
    expect((await enter(PASSWORD)).error).toContain("didn’t open");
    expect(startDemo).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalled();
  });

  it("stops making demos when there are a hundred", async () => {
    vi.mocked(countDemoAccounts).mockResolvedValue(400);
    expect((await enter(PASSWORD)).error).toContain("Too many people");
    expect(startDemo).not.toHaveBeenCalled();
  });

  it("says that it didn’t work when making the project fails, without saying what was typed", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(startDemo).mockRejectedValue(new Error("no database"));
    expect((await enter(PASSWORD)).error).toContain("didn’t open");
    expect(log.mock.calls.flat().join(" ")).not.toContain(PASSWORD);
  });

  it("doesn’t exist without a password on the server", async () => {
    vi.stubEnv("DEMO_PASSWORD", undefined);
    await expect(enter("")).rejects.toThrow("not found");
    await expect(enter(PASSWORD)).rejects.toThrow("not found");
    expect(countDemoTry).not.toHaveBeenCalled();
  });

  it("leaves somebody who is signed in where they were", async () => {
    vi.mocked(getSessionUser).mockResolvedValue({ id: "someone", email: "someone@school.example" });
    await expect(enter(PASSWORD)).rejects.toThrow("go to /projects");
    expect(startDemo).not.toHaveBeenCalled();
  });
});
