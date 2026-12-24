import "server-only";

const DRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files";
const FILE_FIELDS = "id,name,mimeType,trashed,capabilities(canEdit,canReadRevisions)";
const REQUEST_TIMEOUT_MS = 15_000;

// Google answered, but with an error. A request that got no answer at all
// throws something else, because then we can't know whether it worked.
export class DriveApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly reason?: string,
  ) {
    super(message);
    this.name = "DriveApiError";
  }
}

export type DriveFileInfo = {
  id: string;
  name: string;
  mimeType: string;
  trashed: boolean;
  canEdit: boolean;
  canReadRevisions: boolean;
};

type FileResponse = {
  id: string;
  name: string;
  mimeType: string;
  trashed?: boolean;
  capabilities?: { canEdit?: boolean; canReadRevisions?: boolean };
};

// Under drive.file this only works for files the user picked in the Picker
// (or that GroupSplit created). Anything else comes back as 404.
export async function getDriveFileInfo(accessToken: string, fileId: string): Promise<DriveFileInfo> {
  const params = new URLSearchParams({ fields: FILE_FIELDS, supportsAllDrives: "true" });
  const response = await fetch(`${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?${params}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  return readFile(response, "lookup");
}

// Makes an empty file in the person's own Drive. It has to be the Drive API:
// the Docs API's own "create" is refused under drive.file.
export async function createDriveFile(
  accessToken: string,
  file: { name: string; mimeType: string },
): Promise<DriveFileInfo> {
  const response = await fetch(`${DRIVE_FILES_URL}?${new URLSearchParams({ fields: FILE_FIELDS })}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, mimeType: file.mimeType }),
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  return readFile(response, "create");
}

async function readFile(response: Response, request: string): Promise<DriveFileInfo> {
  if (!response.ok) {
    throw new DriveApiError(
      `Drive file ${request} failed (${response.status})`,
      response.status,
      await readErrorReason(response),
    );
  }

  const file = (await response.json()) as FileResponse;
  return {
    id: file.id,
    name: file.name,
    mimeType: file.mimeType,
    trashed: file.trashed ?? false,
    canEdit: file.capabilities?.canEdit ?? false,
    canReadRevisions: file.capabilities?.canReadRevisions ?? false,
  };
}

// Google uses 403 for "no access", "storage is full" and "slow down"; only the
// reason tells them apart.
async function readErrorReason(response: Response): Promise<string | undefined> {
  try {
    const body = (await response.json()) as { error?: { errors?: { reason?: string }[] } };
    return body.error?.errors?.[0]?.reason;
  } catch {
    return undefined;
  }
}
