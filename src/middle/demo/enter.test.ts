import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDemoAccounts, findDemoAccounts, signInToDemo } from "@/backend/demo/accounts";
import { writeDemoProject } from "@/backend/demo/project";
import { saveConfirmation } from "@/backend/report/input";
import { currentReport } from "@/middle/report/service";
import { storedReport } from "@/middle/report/testData";
import { removeDemos } from "./cleanUp";
import { startDemo } from "./enter";

vi.mock("@/backend/demo/accounts");
vi.mock("@/backend/demo/project");
vi.mock("@/backend/report/input");
vi.mock("@/middle/report/service");
vi.mock("./cleanUp");

const now = new Date("2027-02-24T17:00:00Z");

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(createDemoAccounts).mockResolvedValue(["id-robin", "id-hannah", "id-mateo", "id-owen"]);
  vi.mocked(findDemoAccounts).mockResolvedValue(["id-robin", "id-hannah"]);
  vi.mocked(currentReport).mockResolvedValue(storedReport());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("startDemo", () => {
  it("makes a group and a project, and signs in as the one who started it", async () => {
    const projectId = await startDemo(now);

    const [demo] = vi.mocked(writeDemoProject).mock.calls[0];
    expect(demo.project).toMatchObject({ id: projectId, created_by: "id-robin" });
    expect(demo.members.map((member) => member.user_id)).toEqual(["id-robin", "id-hannah", "id-mateo", "id-owen"]);

    const [accounts] = vi.mocked(createDemoAccounts).mock.calls[0];
    expect(signInToDemo).toHaveBeenCalledExactlyOnceWith(accounts[0].email, accounts[0].password);
    expect(removeDemos).not.toHaveBeenCalled();
  });

  it("gives a password to the visitor's account only, and never the same one twice", async () => {
    await startDemo(now);
    await startDemo(now);
    const [first, second] = vi.mocked(createDemoAccounts).mock.calls.map(([accounts]) => accounts);

    expect(first.map((account) => typeof account.password)).toEqual(["string", "undefined", "undefined", "undefined"]);
    expect(first[0].password!.length).toBeGreaterThan(40);
    expect(first[0].password).not.toBe(second[0].password);
    expect(new Set([...first, ...second].map((account) => account.email)).size).toBe(8);
  });

  it("lets a teammate confirm the numbers the scoring gave", async () => {
    const projectId = await startDemo(now);
    expect(currentReport).toHaveBeenCalledWith(projectId);
    expect(saveConfirmation).toHaveBeenCalledWith(projectId, "id-mateo", expect.objectContaining({ maya: 38 }));
  });

  it("still opens when the report can’t be worked out", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(currentReport).mockRejectedValue(new Error("no Python"));
    await expect(startDemo(now)).resolves.toEqual(expect.any(String));
    expect(signInToDemo).toHaveBeenCalledOnce();
    expect(removeDemos).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledOnce();
  });

  it.each([
    ["the accounts", createDemoAccounts],
    ["the project", writeDemoProject],
    ["signing in", signInToDemo],
  ])("deletes everything again when %s fail", async (_what, step) => {
    vi.mocked<(...input: never[]) => Promise<unknown>>(step).mockRejectedValue(new Error("no database"));
    await expect(startDemo(now)).rejects.toThrow("no database");

    const [accounts] = vi.mocked(createDemoAccounts).mock.calls[0];
    expect(findDemoAccounts).toHaveBeenCalledWith(accounts.map((account) => account.email));
    expect(removeDemos).toHaveBeenCalledExactlyOnceWith(["id-robin", "id-hannah"]);
  });

  it("keeps the first problem when deleting fails too", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(writeDemoProject).mockRejectedValue(new Error("no database"));
    vi.mocked(findDemoAccounts).mockRejectedValue(new Error("still no database"));
    await expect(startDemo(now)).rejects.toThrow("no database");
    expect(log).toHaveBeenCalledWith("A demo that didn't work could not be deleted:", "still no database");
  });
});
