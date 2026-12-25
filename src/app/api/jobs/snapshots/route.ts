import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedJob } from "@/middle/jobs/auth";
import { sendReminders } from "@/middle/nudges/reminders";
import { runSnapshotJob } from "@/middle/snapshots/runner";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  if (!isAuthorizedJob(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // Reminders and files don't depend on each other, so one can fail alone.
  await sendReminders().catch((error) => {
    console.error("Reminders failed:", error instanceof Error ? error.message : error);
  });

  try {
    return NextResponse.json(await runSnapshotJob());
  } catch (error) {
    console.error("Snapshot job failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "job_failed" }, { status: 500 });
  }
}
