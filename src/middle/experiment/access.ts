import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedJob } from "@/middle/jobs/auth";

// The programs in experiment/ make their projects and fetch the results through
// /api/experiment. These addresses exist only while the site runs with
// "npm run dev" on a laptop that has test accounts in its settings. On the live
// site they answer 404 like any other address that doesn't exist.

type Settings = Record<string, string | undefined>;

// The email addresses of the test accounts in the order A, B, C, ... or null
// when there is no experiment here.
export function testAccounts(settings: Settings = process.env): string[] | null {
  if (settings.NODE_ENV !== "development" || settings.VERCEL) return null;

  const emails = (settings.EXPERIMENT_ACCOUNTS ?? "").split(",").map((email) => email.trim().toLowerCase());
  const accounts = emails.filter((email) => email !== "");
  return accounts.length > 0 ? accounts : null;
}

// Something the runner should show to the person who started it.
export class ExperimentError extends Error {}

// Lets the runner in, and nobody else. The work gets the test accounts, and
// answers null when there is nothing at this address for them.
export async function answerRunner(
  request: NextRequest,
  work: (accounts: string[]) => Promise<object | null>,
  settings: Settings = process.env,
): Promise<NextResponse> {
  const accounts = testAccounts(settings);
  if (!accounts) return problem(404, "not_found");
  if (!isAuthorizedJob(request.headers.get("authorization"), settings.CRON_SECRET)) return problem(401, "unauthorized");

  try {
    const answer = await work(accounts);
    return answer ? NextResponse.json(answer) : problem(404, "not_found");
  } catch (error) {
    if (error instanceof ExperimentError) return problem(400, error.message);
    console.error("Experiment:", error instanceof Error ? error.message : error);
    return problem(500, "The site couldn't do that. Its own window says why.");
  }
}

function problem(status: number, error: string): NextResponse {
  return NextResponse.json({ error }, { status });
}
