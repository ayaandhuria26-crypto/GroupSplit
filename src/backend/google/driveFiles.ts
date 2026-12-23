import "server-only";

const DRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files";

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
  const params = new URLSearchParams({
    fields: "id,name,mimeType,trashed,capabilities(canEdit,canReadRevisions)",
    supportsAllDrives: "true",
  });

  const response = await fetch(`${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?${params}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new DriveApiError(`Drive file lookup failed (${response.status})`, response.status);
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
