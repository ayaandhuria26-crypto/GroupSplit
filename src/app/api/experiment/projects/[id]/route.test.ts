import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listMemberEmails, updateProject } from "@/backend/experiment/store";
import { loadReportRows } from "@/backend/report/rows";
import { rows } from "@/middle/report/testData";
import { GET, PATCH } from "./route";

vi.mock("@/backend/experiment/store");
vi.mock("@/backend/report/rows");

const PROJECT = "5e8b1c1e-3f1d-4d4f-9a53-0f3a1f0b9c11";
const context = { params: Promise.resolve({ id: PROJECT }) };

function request(secret: string, body?: object) {
  return new NextRequest(`http://localhost:3000/api/experiment/projects/${PROJECT}`, {
    method: body ? "PATCH" : "GET",
    headers: { authorization: `Bearer ${secret}` },
    body: body && JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("CRON_SECRET", "s3cret");
  vi.stubEnv("EXPERIMENT_ACCOUNTS", "a@test.example,b@test.example");
  vi.mocked(listMemberEmails).mockResolvedValue(["a@test.example", "b@test.example"]);
  vi.mocked(loadReportRows).mockResolvedValue(rows());
});

afterEach(() => vi.unstubAllEnvs());

describe("/api/experiment/projects/[id]", () => {
  it("exports a project of the test accounts", async () => {
    const answer = await GET(request("s3cret"), context);
    expect(answer.status).toBe(200);
    expect((await answer.json()).project.members).toEqual(["maya", "leo", "sam"]);
  });

  it("changes the dates", async () => {
    const answer = await PATCH(request("s3cret", { due: "2027-01-16", tasks: [] }), context);
    expect(answer.status).toBe(200);
    expect(updateProject).toHaveBeenCalledExactlyOnceWith(PROJECT, "2027-01-16", []);
  });

  it("reads nothing on the live site, with a wrong secret, or for a real group", async () => {
    expect((await GET(request("wrong"), context)).status).toBe(401);
    vi.mocked(listMemberEmails).mockResolvedValue(["a@test.example", "real.student@school.test"]);
    expect((await GET(request("s3cret"), context)).status).toBe(404);
    vi.mocked(listMemberEmails).mockResolvedValue(["a@test.example", "b@test.example"]);
    vi.stubEnv("VERCEL", "1");
    expect((await GET(request("s3cret"), context)).status).toBe(404);
    expect((await PATCH(request("s3cret", { due: "2027-01-16", tasks: [] }), context)).status).toBe(404);
    expect(loadReportRows).not.toHaveBeenCalled();
    expect(updateProject).not.toHaveBeenCalled();
  });
});
