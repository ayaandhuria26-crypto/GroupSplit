// Terminal entry point for the self-test:  npm run self-test

import { ConfigError, loadConfig } from "./config.ts";
import { NotSignedInError, runSelfTest } from "./middle/selfTest.ts";
import { GoogleApiError } from "./backend/googleClient.ts";

const EDITS = 3;
const PAUSE_MS = 60_000;

try {
  const report = await runSelfTest(loadConfig(), {
    edits: EDITS,
    pauseMs: PAUSE_MS,
    onProgress: (message) => console.log(`[${new Date().toLocaleTimeString()}] ${message}`),
  });

  const passed = report.results.filter((r) => r.status === "pass").length;
  console.log(`\n${passed} of ${report.results.length} checks passed on "${report.documentTitle}":\n`);
  for (const result of report.results) {
    console.log(`${result.status.toUpperCase().padEnd(5)} ${result.id}. ${result.title}`);
    console.log(`      ${result.details}`);
  }
  console.log(`\nSaved to ${report.savedTo}`);
} catch (error) {
  if (error instanceof ConfigError || error instanceof NotSignedInError) {
    console.error(error.message);
  } else if (error instanceof GoogleApiError) {
    console.error(error.summary);
  } else {
    console.error(error);
  }
  process.exit(1);
}
