import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { answerRunner, ExperimentError, testAccounts } from "./access";

const settings = { NODE_ENV: "development", CRON_SECRET: "s3cret", EXPERIMENT_ACCOUNTS: "a@test.example, B@test.example," };

function asking(secret = "s3cret") {
  return new NextRequest("http://localhost:3000/api/experiment", { headers: { authorization: `Bearer ${secret}` } });
}

beforeEach(() => {
  vi.spyOn(console, "error").mockReset().mockImplementation(() => {});
});

describe("testAccounts", () => {
  it("keeps the order of the settings", () => {
    expect(testAccounts(settings)).toEqual(["a@test.example", "b@test.example"]);
  });

  it("is only there on a laptop with test accounts", () => {
    expect(testAccounts({ ...settings, VERCEL: "1" })).toBeNull();
    expect(testAccounts({ ...settings, NODE_ENV: "production" })).toBeNull();
    expect(testAccounts({ ...settings, NODE_ENV: undefined })).toBeNull();
    expect(testAccounts({ ...settings, EXPERIMENT_ACCOUNTS: undefined })).toBeNull();
    expect(testAccounts({ ...settings, EXPERIMENT_ACCOUNTS: " , " })).toBeNull();
  });
});

describe("answerRunner", () => {
  it("gives the work the test accounts, and the answer to the runner", async () => {
    const answer = await answerRunner(asking(), async (accounts) => ({ accounts }), settings);
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ accounts: ["a@test.example", "b@test.example"] });
  });

  it("does nothing for anybody else", async () => {
    const work = vi.fn();
    const status = async (request: NextRequest, changed: Partial<Record<string, string>>) =>
      (await answerRunner(request, work, { ...settings, ...changed })).status;

    expect(await status(asking("wrong"), {})).toBe(401);
    expect(await status(new NextRequest("http://localhost:3000/api/experiment"), {})).toBe(401);
    expect(await status(asking(""), { CRON_SECRET: "" })).toBe(401);
    // The right secret doesn't help where there is no experiment.
    expect(await status(asking(), { VERCEL: "1" })).toBe(404);
    expect(await status(asking(), { NODE_ENV: "production" })).toBe(404);
    expect(await status(asking(), { EXPERIMENT_ACCOUNTS: "" })).toBe(404);
    expect(work).not.toHaveBeenCalled();
  });

  it("answers 404 when there is nothing for the test accounts", async () => {
    expect((await answerRunner(asking(), async () => null, settings)).status).toBe(404);
  });

  it("shows its own sentences, and keeps every other problem to itself", async () => {
    const known = await answerRunner(asking(), () => Promise.reject(new ExperimentError("A due date is wrong.")), settings);
    expect([known.status, await known.json()]).toEqual([400, { error: "A due date is wrong." }]);

    const unknown = await answerRunner(asking(), () => Promise.reject(new Error("duplicate key")), settings);
    expect(unknown.status).toBe(500);
    expect(JSON.stringify(await unknown.json())).not.toContain("duplicate key");
    expect(console.error).toHaveBeenCalledWith("Experiment:", "duplicate key");
  });
});
