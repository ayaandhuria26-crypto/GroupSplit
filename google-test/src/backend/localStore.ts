// Keeps test data on disk in google-test/.data/ (git-ignored), so the saved
// refresh token can be re-tested after 7 days.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { TokenSet } from "./googleAuth.ts";

const DATA_DIR = new URL("../../.data/", import.meta.url);
const TOKENS_FILE = new URL("tokens.json", DATA_DIR);
const RESULTS_FILE = new URL("results.json", DATA_DIR);

export function loadTokens(): TokenSet | null {
  return existsSync(TOKENS_FILE) ? (JSON.parse(readFileSync(TOKENS_FILE, "utf8")) as TokenSet) : null;
}

export function saveTokens(tokens: TokenSet): void {
  writeJson(TOKENS_FILE, tokens);
}

// Returns the file path so the page can say where the results went.
export function saveResults(results: unknown): string {
  writeJson(RESULTS_FILE, results);
  return fileURLToPath(RESULTS_FILE);
}

function writeJson(file: URL, value: unknown): void {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(file, JSON.stringify(value, null, 2));
}
