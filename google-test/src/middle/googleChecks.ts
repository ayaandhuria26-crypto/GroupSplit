// The Day 1 Google checks (SPEC.md section 4). Each check calls the backend
// and turns the outcome into a pass/fail line with an explanation.

import type { AppConfig } from "../config.ts";
import { countRecentActivity } from "../backend/driveActivity.ts";
import { DRIVE_FILE_SCOPE, FULL_DRIVE_SCOPE, refreshAccessToken, type TokenSet } from "../backend/googleAuth.ts";
import { GoogleApiError } from "../backend/googleClient.ts";
import { getDocument } from "../backend/googleDocs.ts";
import { exportAsPlainText, getFileInfo, listRevisions, type Revision } from "../backend/googleDrive.ts";

export type CheckResult = {
  id: string;
  title: string;
  status: "pass" | "fail";
  details: string;
};

type Outcome = { passed: boolean; details: string };

const MS_PER_DAY = 86_400_000;

export async function runGoogleChecks(config: AppConfig, tokens: TokenSet, fileId: string): Promise<CheckResult[]> {
  const { accessToken } = tokens;

  return [
    // Explains check 1: Google hides revisions on files you can only view.
    await runCheck("0", "File access (owner and permissions)", async () => {
      const file = await getFileInfo(accessToken, fileId);
      const yesNo = (value: boolean) => (value ? "yes" : "no");
      return {
        passed: file.canReadRevisions,
        details:
          `"${file.name}": owned by you: ${yesNo(file.ownedByMe)}, can edit: ${yesNo(file.canEdit)}, ` +
          `can read revisions: ${yesNo(file.canReadRevisions)}.`,
      };
    }),

    ...(await checkRevisionHistory(accessToken, fileId)),

    await runCheck("2", "Drive Activity API works under drive.file", async () => {
      const count = await countRecentActivity(accessToken, fileId);
      return { passed: true, details: `${count} activity records returned.` };
    }),

    await runCheck("3a", "Current text can be exported (Drive)", async () => {
      const text = await exportAsPlainText(accessToken, fileId);
      return { passed: text.length > 0, details: `${text.length} characters exported.` };
    }),

    await runCheck("3b", "Document can be read (Docs API)", async () => {
      const doc = await getDocument(accessToken, fileId);
      return { passed: true, details: `Title: "${doc.title}".` };
    }),

    await runCheck("4", "Refresh token can renew access", () => tryRefresh(config, tokens)),

    await runCheck("5", "Only safe scopes were granted", async () => {
      const hasDriveFile = tokens.scopes.includes(DRIVE_FILE_SCOPE);
      const hasFullDrive = tokens.scopes.includes(FULL_DRIVE_SCOPE);
      return {
        passed: hasDriveFile && !hasFullDrive,
        details:
          `Granted: ${tokens.scopes.join(", ")}. ` +
          "Whether drive.file counts as non-sensitive is checked by hand on the Cloud console's Data Access page.",
      };
    }),
  ];
}

// Used on its own 7+ days later to see whether Testing mode expired the token.
export function checkSavedRefreshToken(config: AppConfig, tokens: TokenSet): Promise<CheckResult> {
  const ageInDays = (Date.now() - Date.parse(tokens.obtainedAt)) / MS_PER_DAY;
  return runCheck("4", `Saved refresh token still works (${ageInDays.toFixed(1)} days old)`, () =>
    tryRefresh(config, tokens),
  );
}

// Check 1 gives two results from one request: can we read revisions, and do they include emails?
async function checkRevisionHistory(accessToken: string, fileId: string): Promise<CheckResult[]> {
  const readableTitle = "Revision history is readable";
  const emailTitle = "Each revision includes the editor's email";

  let revisions: Revision[];
  try {
    revisions = await listRevisions(accessToken, fileId);
  } catch (error) {
    return [
      { id: "1", title: readableTitle, status: "fail", details: describeError(error) },
      { id: "1b", title: emailTitle, status: "fail", details: "Skipped because revisions couldn't be read." },
    ];
  }

  const editors = [...new Set(revisions.map((r) => r.editorName ?? "unknown"))];
  const withEmail = revisions.filter((r) => r.editorEmail !== null).length;
  const allHaveEmail = revisions.length > 0 && withEmail === revisions.length;

  return [
    {
      id: "1",
      title: readableTitle,
      status: revisions.length > 0 ? "pass" : "fail",
      details: `${revisions.length} revisions. Editors seen: ${editors.join(", ") || "none"}.`,
    },
    {
      id: "1b",
      title: emailTitle,
      status: allHaveEmail ? "pass" : "fail",
      details:
        `${withEmail} of ${revisions.length} revisions include an email. ` +
        "Re-run after a second account has edited the doc to see if other people's emails show.",
    },
  ];
}

async function tryRefresh(config: AppConfig, tokens: TokenSet): Promise<Outcome> {
  if (!tokens.refreshToken) {
    return { passed: false, details: "Google didn't return a refresh token. Sign in again from the start page." };
  }
  const { expiresInSeconds } = await refreshAccessToken(config.google, tokens.refreshToken);
  return {
    passed: true,
    details:
      `New access token received (valid ${expiresInSeconds}s). Refresh token saved ${tokens.obtainedAt}. ` +
      'Use "Test saved refresh token" after 7 days to confirm the Testing-mode expiry.',
  };
}

async function runCheck(id: string, title: string, check: () => Promise<Outcome>): Promise<CheckResult> {
  try {
    const { passed, details } = await check();
    return { id, title, status: passed ? "pass" : "fail", details };
  } catch (error) {
    return { id, title, status: "fail", details: describeError(error) };
  }
}

function describeError(error: unknown): string {
  if (error instanceof GoogleApiError) return error.summary;
  return error instanceof Error ? error.message : String(error);
}
