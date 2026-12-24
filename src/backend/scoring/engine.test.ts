import { afterEach, describe, expect, it, vi } from "vitest";
import { projectRecord } from "@/middle/report/projectRecord";
import { copy, edit, ratings, rows, task } from "@/middle/report/testData";
import { scoreProject, splitOpenTasks } from "./engine";

// These start the real Python code in scoring/, so they also notice when one
// side of the bridge changes and the other doesn't.
describe("with Python on this computer", () => {
  it("shares out the open tasks", async () => {
    const owners = await splitOpenTasks(
      [
        { task_id: "slides", complexity: "Complex", owner: "maya" },
        { task_id: "intro", complexity: "Moderate", owner: null },
        { task_id: "sources", complexity: "Simple", owner: null },
      ],
      ["maya", "leo"],
    );
    expect(owners).toEqual({ intro: "leo", sources: "leo" });
  });

  it("works out a report from what the database has", async () => {
    const project = rows({
      copies: [
        copy("c1", "2027-01-05T15:00:00+00:00", "Dust storms"),
        copy("c2", "2027-01-05T15:02:00+00:00", "Dust storms\nMaya wrote these seven words, café too.", {
          previous_check_at: "2027-01-05T15:00:00+00:00",
        }),
        copy("c3", "2027-01-07T15:02:00+00:00", "Dust storms\nMaya wrote these seven words, café too.\nLeo wrote three.", {
          previous_check_at: "2027-01-07T15:00:00+00:00",
        }),
      ],
      edits: [
        edit("maya", "c2", { occurred_at: "2027-01-05T15:01:00+00:00" }),
        edit("leo", "c3", { occurred_at: "2027-01-07T15:01:00+00:00" }),
      ],
      tasks: [task("sam", { size: "S", status: "done", completed_at: "2027-01-06T15:00:00+00:00", due_date: "2027-01-06" })],
      ratings: ratings({ maya: { leo: 60, sam: 40 }, leo: { maya: 50, sam: 50 } }),
    });

    const result = await scoreProject(projectRecord(project, new Date("2027-01-08T15:00:00Z")));

    expect(result.files[0].wrote).toEqual({ before: 2, maya: 7, leo: 3 });
    expect(result.files[0].text).toEqual([
      [{ by: ["before"], edited: [], text: "Dust storms" }],
      [{ by: ["maya"], edited: [], text: "Maya wrote these seven words, café too." }],
      [{ by: ["leo"], edited: [], text: "Leo wrote three." }],
    ]);
    expect(result.signals.content).toEqual({ maya: 70, leo: 30, sam: 0 });
    expect(result.signals.tasks).toEqual({ maya: 0, leo: 0, sam: 100 });
    expect(result.signals.communication).toBeNull();
    expect(result.days).toEqual({ maya: { "2027-01-05": 7 }, leo: { "2027-01-07": 3 }, sam: {} });
    expect(result.fair_range[0]).toBeCloseTo(70 / 3);

    const total = Object.values(result.shares ?? {}).reduce((sum, share) => sum + share, 0);
    expect(total).toBeCloseTo(100);
  });

  it("says what went wrong", async () => {
    const nobody = splitOpenTasks([{ task_id: "intro", complexity: "Simple", owner: null }], []);
    await expect(nobody).rejects.toThrow("There are no members to split the tasks among.");
  });
});

describe("with the function on Vercel", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("asks the site's own function, with the secret", async () => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "groupsplit.example");
    vi.stubEnv("CRON_SECRET", "secret-word");
    const fetched = vi.fn(async (_address: string, _options: RequestInit) => Response.json({ intro: "leo" }));
    vi.stubGlobal("fetch", fetched);

    expect(await splitOpenTasks([{ task_id: "intro", complexity: "Simple", owner: null }], ["leo"])).toEqual({ intro: "leo" });

    const [address, options] = fetched.mock.calls[0];
    expect(address).toBe("https://groupsplit.example/api/score");
    expect(new Headers(options.headers).get("authorization")).toBe("Bearer secret-word");
    expect(JSON.parse(options.body as string)).toEqual({
      ask: "split",
      tasks: [{ task_id: "intro", complexity: "Simple", owner: null }],
      members: ["leo"],
    });
  });

  it("fails when the function does", async () => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "groupsplit.example");
    vi.stubEnv("CRON_SECRET", "secret-word");
    vi.stubGlobal("fetch", async () => new Response("no", { status: 401 }));
    await expect(splitOpenTasks([], ["leo"])).rejects.toThrow("401");
  });
});
