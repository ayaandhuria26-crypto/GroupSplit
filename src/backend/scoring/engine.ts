import "server-only";
import { spawn } from "node:child_process";
import path from "node:path";
import { required } from "../env";
import type { ProjectRecord, ScoringResult, SplitTask } from "./types";

// Runs the Python code in scoring/. Online that is a function of its own
// (api/score.py). On a laptop there is no such function, so the site starts
// Python itself.

const TIMEOUT_MS = 60_000;

// Who should get which of the open tasks, as { taskId: userId }.
export function splitOpenTasks(tasks: SplitTask[], members: string[]): Promise<Record<string, string>> {
  return ask({ ask: "split", tasks, members });
}

export function scoreProject(project: ProjectRecord): Promise<ScoringResult> {
  return ask({ ask: "report", project });
}

async function ask<Answer>(question: object): Promise<Answer> {
  const body = JSON.stringify(question);
  // Only there on Vercel, and only when "Enable access to System Environment
  // Variables" is ticked in the project's settings.
  const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const answer = domain ? await askFunction(domain, body) : await askLocalPython(body);
  return JSON.parse(answer) as Answer;
}

async function askFunction(domain: string, body: string): Promise<string> {
  const response = await fetch(`https://${domain}/api/score`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${required("CRON_SECRET", process.env.CRON_SECRET)}`,
      "Content-Type": "application/json",
    },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`The scoring answered with status ${response.status}`);
  return response.text();
}

function askLocalPython(body: string): Promise<string> {
  const folder = process.cwd();
  const python = process.platform === "win32" ? ["Scripts", "python.exe"] : ["bin", "python"];

  return new Promise((resolve, reject) => {
    // The comment keeps the build from packing all of .venv into the site.
    const child = spawn(path.join(/* turbopackIgnore: true */ folder, ".venv", ...python), ["-m", "scoring"], {
      cwd: folder,
      timeout: TIMEOUT_MS,
      windowsHide: true,
    });

    const answer: Buffer[] = [];
    const complaints: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => answer.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => complaints.push(chunk));

    child.on("error", (error) => reject(new Error(`Python could not be started: ${error.message}`)));
    child.on("close", (code) => {
      if (code === 0) resolve(Buffer.concat(answer).toString("utf8"));
      else reject(new Error(`The scoring stopped with code ${code}: ${Buffer.concat(complaints).toString("utf8").trim()}`));
    });

    // Python may stop before it has read everything. "close" says why.
    child.stdin.on("error", () => {});
    child.stdin.end(body);
  });
}
