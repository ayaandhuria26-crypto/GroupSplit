import "server-only";
import { DOC_TEXT_FIELDS, docText, type GoogleDoc } from "./docText";
import { DriveApiError } from "./driveFiles";
import { SLIDES_TEXT_FIELDS, slidesText, type GoogleSlides } from "./slidesText";

// Everything we ask Google about a linked file: has it changed, what does it say
// now, who edited it, and a PDF of it when the project is turned in.

const DRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files";
const DOCS_URL = "https://docs.googleapis.com/v1/documents";
const SLIDES_URL = "https://slides.googleapis.com/v1/presentations";
const GOOGLE_DOC = "application/vnd.google-apps.document";
const GOOGLE_SLIDES = "application/vnd.google-apps.presentation";
const REQUEST_TIMEOUT_MS = 15_000;
// Google needs a while to turn a long file with pictures into a PDF.
const PDF_TIMEOUT_MS = 25_000;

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
  if (mimeType === GOOGLE_DOC) return readDoc(accessToken, fileId, "PREVIEW_SUGGESTIONS_ACCEPTED");
  if (mimeType === GOOGLE_SLIDES) return readSlides(accessToken, fileId);
  return exportText(accessToken, fileId);
}

// The Slides API says where each slide ends, so a slide that was moved can be
// compared with itself. Until it's switched on in our Google Cloud project,
// Drive's text has to do.
async function readSlides(accessToken: string, fileId: string): Promise<string> {
  try {
    const response = await googleGet(accessToken, `${SLIDES_URL}/${encodeURIComponent(fileId)}`, {
      fields: SLIDES_TEXT_FIELDS,
    });
    return slidesText((await response.json()) as GoogleSlides);
  } catch (error) {
    const isSwitchedOff =
      error instanceof DriveApiError && ["accessNotConfigured", "SERVICE_DISABLED"].includes(error.reason ?? "");
    if (!isSwitchedOff) throw error;
    return exportText(accessToken, fileId);
  }
}

async function exportText(accessToken: string, fileId: string): Promise<string> {
  const response = await googleGet(accessToken, `${driveFile(fileId)}/export`, { mimeType: "text/plain" });
  return response.text();
}

// Whether a Doc has suggested words that nobody accepted or turned down yet.
export async function hasOpenSuggestions(accessToken: string, fileId: string): Promise<boolean> {
  // Words typed between two reads look like a suggestion too, so look twice.
  return (await differsWithSuggestions(accessToken, fileId)) && (await differsWithSuggestions(accessToken, fileId));
}

async function differsWithSuggestions(accessToken: string, fileId: string): Promise<boolean> {
  const [accepted, turnedDown] = await Promise.all([
    readDoc(accessToken, fileId, "PREVIEW_SUGGESTIONS_ACCEPTED"),
    readDoc(accessToken, fileId, "PREVIEW_WITHOUT_SUGGESTIONS"),
  ]);
  return accepted !== turnedDown;
}

async function readDoc(
  accessToken: string,
  fileId: string,
  suggestionsViewMode: "PREVIEW_SUGGESTIONS_ACCEPTED" | "PREVIEW_WITHOUT_SUGGESTIONS",
): Promise<string> {
  const response = await googleGet(accessToken, `${DOCS_URL}/${encodeURIComponent(fileId)}`, {
    includeTabsContent: "true",
    suggestionsViewMode,
    fields: DOC_TEXT_FIELDS,
  });
  return docText((await response.json()) as GoogleDoc);
}

// Google refuses PDFs over 10 MB, with the reason "exportSizeLimitExceeded".
export async function exportPdf(accessToken: string, fileId: string): Promise<Uint8Array> {
  const url = `${driveFile(fileId)}/export`;
  const response = await googleGet(accessToken, url, { mimeType: "application/pdf" }, PDF_TIMEOUT_MS);
  return new Uint8Array(await response.arrayBuffer());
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

async function googleGet(
  accessToken: string,
  url: string,
  params: Record<string, string>,
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const response = await fetch(`${url}?${new URLSearchParams(params)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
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
    type Reasons = { reason?: string }[];
    const { error } = (await response.json()) as { error?: { errors?: Reasons; details?: Reasons } };
    // Drive has a list of errors. The Docs and Slides APIs put it under "details".
    return error?.errors?.[0]?.reason ?? error?.details?.find(({ reason }) => reason)?.reason;
  } catch {
    return undefined;
  }
}
