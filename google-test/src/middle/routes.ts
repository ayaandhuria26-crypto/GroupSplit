// One handler per URL. Handlers read the request, call the backend or the
// Google checks, and pick which frontend page to send back.

import { randomUUID } from "node:crypto";
import type { AppConfig } from "../config.ts";
import { buildConsentUrl, exchangeCodeForTokens, type TokenSet } from "../backend/googleAuth.ts";
import { loadTokens, saveResults, saveTokens } from "../backend/localStore.ts";
import { pickerPage, pickerScript, resultsPage, startPage } from "../frontend/pages.ts";
import { errorPage, html, javascript, redirect, type Reply } from "./http.ts";
import { checkSavedRefreshToken, runGoogleChecks } from "./googleChecks.ts";

export type Handler = (url: URL) => Reply | Promise<Reply>;

export function createRoutes(config: AppConfig): Map<string, Handler> {
  let tokens: TokenSet | null = loadTokens();
  const pendingStates = new Set<string>();

  const requireSignIn = (): Reply | null =>
    tokens ? null : errorPage(401, "Not signed in", "Sign in with Google first.");

  return new Map<string, Handler>([
    [
      "/",
      () => {
        const state = randomUUID();
        pendingStates.add(state);
        return html(
          startPage({
            consentUrl: buildConsentUrl(config.google, state),
            savedTokenDate: tokens?.refreshToken ? tokens.obtainedAt : null,
          }),
        );
      },
    ],

    [
      "/callback",
      async (url) => {
        const googleError = url.searchParams.get("error");
        if (googleError) return errorPage(400, "Sign-in cancelled", `Google said: ${googleError}`);

        const state = url.searchParams.get("state");
        if (!state || !pendingStates.delete(state)) {
          return errorPage(400, "Sign-in link expired", "Start again from the home page.");
        }

        const code = url.searchParams.get("code");
        if (!code) return errorPage(400, "Sign-in failed", "Google didn't send a sign-in code.");

        tokens = await exchangeCodeForTokens(config.google, code);
        saveTokens(tokens);
        return redirect("/pick");
      },
    ],

    [
      "/pick",
      () =>
        requireSignIn() ??
        html(
          pickerPage({
            accessToken: tokens!.accessToken,
            apiKey: config.google.apiKey,
            appId: config.google.projectNumber,
          }),
        ),
    ],

    [
      "/check",
      async (url) => {
        const notSignedIn = requireSignIn();
        if (notSignedIn) return notSignedIn;

        const fileId = url.searchParams.get("fileId");
        if (!fileId) return errorPage(400, "No file picked", "Pick a Google Doc first.");

        const results = await runGoogleChecks(config, tokens!, fileId);
        const savedTo = saveResults({ ranAt: new Date().toISOString(), fileId, results });
        console.table(results.map(({ id, status, title }) => ({ id, status, title })));
        return html(resultsPage({ results, savedTo }));
      },
    ],

    [
      "/refresh-test",
      async () => {
        if (!tokens?.refreshToken) return errorPage(400, "No saved token", "Sign in first to save one.");
        const result = await checkSavedRefreshToken(config, tokens);
        return html(resultsPage({ results: [result], savedTo: null }));
      },
    ],

    ["/assets/picker.js", () => javascript(pickerScript)],
  ]);
}
