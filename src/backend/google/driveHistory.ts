import "server-only";
import { DriveApiError } from "./driveFiles";

// Reads used by the snapshot job: has the file changed, what does it say now,
// and who edited it.

const DRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files";
const REQUEST_TIMEOUT_MS = 15_000;

export type TrackedFileInfo = {
  title: string;
  modifiedAt: string;
  trashed: boolean;
};

export type Revision = {
  id: string;
  modifiedAt: string;
  editorEmail: string | null;
};

export async function getTrackedFileInfo(accessToken: string, fileId: string): Promise<TrackedFileInfo> {
  const response = await driveGet(accessToken, fileId, "", {
    fields: "name,modifiedTime,trashed",
    supportsAllDrives: "true",
  });
  const file = (await response.json()) as { name: string; modifiedTime: string; trashed?: boolean };
  return { title: file.name, modifiedAt: file.modifiedTime, trashed: file.trashed ?? false };
}

export async function exportFileText(accessToken: string, fileId: string): Promise<string> {
  const response = await driveGet(accessToken, fileId, "/export", { mimeType: "text/plain" });
  return response.text();
}

export async function listFileRevisions(accessToken: string, fileId: string): Promise<Revision[]> {
  type Page = {
    revisions?: { id: string; modifiedTime: string; lastModifyingUser?: { emailAddress?: string } }[];
    nextPageToken?: string;
  };

  const revisions: Revision[] = [];
  let pageToken: string | undefined;

  do {
    const response = await driveGet(accessToken, fileId, "/revisions", {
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

async function driveGet(
  accessToken: string,
  fileId: string,
  path: string,
  params: Record<string, string>,
): Promise<Response> {
  const url = `${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}${path}?${new URLSearchParams(params)}`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new DriveApiError(
      `Drive request failed (${response.status})`,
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
