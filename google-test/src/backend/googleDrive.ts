import { googleRequest } from "./googleClient.ts";

const DRIVE_API = "https://www.googleapis.com/drive/v3";

export type Revision = {
  id: string;
  modifiedTime: string;
  editorName: string | null;
  editorEmail: string | null;
};

type RevisionPage = {
  nextPageToken?: string;
  revisions?: Array<{
    id: string;
    modifiedTime: string;
    lastModifyingUser?: { displayName?: string; emailAddress?: string };
  }>;
};

// Every saved revision of a file and who made it. Google pages the list, so keep asking until it's done.
export async function listRevisions(accessToken: string, fileId: string): Promise<Revision[]> {
  const revisions: Revision[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      pageSize: "1000",
      fields: "nextPageToken,revisions(id,modifiedTime,lastModifyingUser(displayName,emailAddress))",
    });
    if (pageToken) params.set("pageToken", pageToken);

    const page = await googleRequest<RevisionPage>(
      `${DRIVE_API}/files/${encodeURIComponent(fileId)}/revisions?${params}`,
      accessToken,
    );

    for (const revision of page.revisions ?? []) {
      revisions.push({
        id: revision.id,
        modifiedTime: revision.modifiedTime,
        editorName: revision.lastModifyingUser?.displayName ?? null,
        editorEmail: revision.lastModifyingUser?.emailAddress ?? null,
      });
    }
    pageToken = page.nextPageToken;
  } while (pageToken);

  return revisions;
}

// The document's current text, the raw material for snapshots.
export function exportAsPlainText(accessToken: string, fileId: string): Promise<string> {
  return googleRequest<string>(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}/export?mimeType=text/plain`,
    accessToken,
    { responseType: "text" },
  );
}
