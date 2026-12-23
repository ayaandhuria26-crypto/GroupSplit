// Stands in for the hosted scheduler during local development: asks the running
// site to take snapshots every two minutes. Run with `npm run snapshots`.

const INTERVAL_MS = 2 * 60 * 1000;
const url = `${process.env.SITE_URL ?? "http://localhost:3000"}/api/jobs/snapshots`;
const secret = process.env.CRON_SECRET;

if (!secret) {
  console.error("CRON_SECRET is missing from .env.local.");
  process.exit(1);
}

async function runOnce(): Promise<void> {
  const time = new Date().toLocaleTimeString();
  try {
    const response = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${secret}` } });
    console.log(time, response.status, await response.text());
  } catch {
    console.log(time, "The site isn't running. Start it with `npm run dev`.");
  }
}

if (process.argv.includes("--once")) {
  await runOnce();
} else {
  while (true) {
    await runOnce();
    await new Promise((resolve) => setTimeout(resolve, INTERVAL_MS));
  }
}

export {};
