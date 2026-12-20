// Runs the Google checks without anyone clicking: creates a fresh doc in the
// signed-in user's Drive, edits it a few times with pauses (so Google saves
// separate revisions), then checks it. Uses the sign-in saved by the web page.

import { setTimeout as sleep } from "node:timers/promises";
import type { AppConfig } from "../config.ts";
import { refreshAccessToken } from "../backend/googleAuth.ts";
import { appendText } from "../backend/googleDocs.ts";
import { createGoogleDoc } from "../backend/googleDrive.ts";
import { loadTokens, saveResults } from "../backend/localStore.ts";
import { runGoogleChecks, type CheckResult } from "./googleChecks.ts";

export type SelfTestOptions = {
  edits: number;
  pauseMs: number;
  onProgress: (message: string) => void;
};

export type SelfTestReport = {
  documentId: string;
  documentTitle: string;
  results: CheckResult[];
  savedTo: string;
};

export class NotSignedInError extends Error {
  constructor() {
    super("No saved sign-in. Run npm start, sign in once in the browser, then run this again.");
    this.name = "NotSignedInError";
  }
}

export async function runSelfTest(config: AppConfig, options: SelfTestOptions): Promise<SelfTestReport> {
  const saved = loadTokens();
  if (!saved?.refreshToken) throw new NotSignedInError();

  // The saved access token may be old; the refresh token gets a fresh one.
  const { accessToken } = await refreshAccessToken(config.google, saved.refreshToken);
  const tokens = { ...saved, accessToken };

  const title = `GroupSplit test doc ${new Date().toISOString().slice(0, 16)} (safe to delete)`;
  const doc = await createGoogleDoc(accessToken, title);
  options.onProgress(`Created "${doc.name}"`);

  for (let edit = 1; edit <= options.edits; edit++) {
    await appendText(accessToken, doc.id, `Edit ${edit}: a sample sentence written by the GroupSplit test.\n`);
    options.onProgress(`Edit ${edit} of ${options.edits} written`);
    await waitWithCountdown(options, "Waiting so Google saves a separate revision");
  }

  const results = await runGoogleChecks(config, tokens, doc.id);
  const savedTo = saveResults({
    ranAt: new Date().toISOString(),
    mode: "self-test",
    fileId: doc.id,
    results,
  });

  return { documentId: doc.id, documentTitle: doc.name, results, savedTo };
}

async function waitWithCountdown(options: SelfTestOptions, reason: string): Promise<void> {
  options.onProgress(`${reason} (${Math.round(options.pauseMs / 1000)}s)...`);
  await sleep(options.pauseMs);
}
