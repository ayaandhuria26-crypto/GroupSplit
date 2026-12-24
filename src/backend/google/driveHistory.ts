import "server-only";
import { DOC_TEXT_FIELDS, docText, type GoogleDoc } from "./docText";
import { DriveApiError } from "./driveFiles";

// Reads used by the snapshot job: has the file changed, what does it say now,
// and who edited it.

const DRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files";
const DOCS_URL = "https://docs.googleapis.com/v1/documents";
const GOOGLE_DOC = "application/vnd.google-apps.document";
const REQUEST_TIMEOUT_MS = 15_000;

export type TrackedFileInfo = {
  title: string;
  mimeType: string;
  modifiedAt: string;
  trashed: boolean;
};

export type Revision = {
  id: string;
  modifiedAt: string;
  editorEmail: string | null;
};

export async function getTrackedFileInfo(accessToken: string, fileId: string): Promise<TrackedFileInfo> {
  const response = await googleGet(accessToken, driveFile(fileId), {
    fields: "name,mimeType,modifiedTime,trashed",
    supportsAllDrives: "true",
  });
  const file = (await response.json()) as { name: string; mimeType: string; modifiedTime: string; trashed?: boolean };
  return { title: file.name, mimeType: file.mimeType, modifiedAt: file.modifiedTime, trashed: file.trashed ?? false };
}

// Drive's text export mixes comments into a Doc and leaves suggestions out until
// someone accepts them, so their words would count for the wrong person. The Docs
// API has no comments in it and can read suggestions as if they were accepted.
export async function readFileText(accessToken: string, fileId: string, mimeType: string): Promise<string> {
  if (mimeType !== GOOGLE_DOC) {
    const response = await googleGet(accessToken, `${driveFile(fileId)}/export`, { mimeType: "text/plain" });
    return response.text();
  }

  const response = await googleGet(accessToken, `${DOCS_URL}/${encodeURIComponent(fileId)}`, {
    includeTabsContent: "true",
    suggestionsViewMode: "PREVIEW_SUGGESTIONS_ACCEPTED",
    fields: DOC_TEXT_FIELDS,
  });
  return docText((await response.json()) as GoogleDoc);
}

export async function listFileRevisions(accessToken: string, fileId: string): Promise<Revision[]> {
  type Page = {
    revisions?: { id: string; modifiedTime: string; lastModifyingUser?: { emailAddress?: string } }[];
    nextPageToken?: string;
  };

  const revisions: Revision[] = [];
  let pageToken: string | undefined;

  do {
    const response = await googleGet(accessToken, `${driveFile(fileId)}/revisions`, {
      fields: "nextPageToken,revisions(id,modifiedTime,lastModifyingUser(emailAddress))",
      pageSize: "1000",
      ...(pageToken && { pageToken }),
    });
    const page = (await response.json()) as Page;

    for (const revision of page.revisions ?? []) {
      revisions.push({
        id: revision.id,
        modifiedAt: revision.modifiedTime,
        editorEmail: revision.lastModifyingUser?.emailAddress?.toLowerCase() ?? null,
      });
    }
    pageToken = page.nextPageToken;
  } while (pageToken);

  return revisions;
}

function driveFile(fileId: string): string {
  return `${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}`;
}

async function googleGet(accessToken: string, url: string, params: Record<string, string>): Promise<Response> {
  const response = await fetch(`${url}?${new URLSearchParams(params)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new DriveApiError(
      `Google request failed (${response.status})`,
      response.status,
      await readErrorReason(response),
    );
  }
  return response;
}

// Google uses 403 for both "no access" and "slow down"; only the reason tells
// them apart.
async function readErrorReason(response: Response): Promise<string | undefined> {
  try {
    const body = (await response.json()) as { error?: { errors?: { reason?: string }[] } };
    return body.error?.errors?.[0]?.reason;
  } catch {
    return undefined;
  }
}
