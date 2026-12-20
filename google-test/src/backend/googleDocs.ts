import { googleRequest } from "./googleClient.ts";

const DOCS_API = "https://docs.googleapis.com/v1/documents";

export type DocumentInfo = {
  documentId: string;
  title: string;
};

export function getDocument(accessToken: string, documentId: string): Promise<DocumentInfo> {
  return googleRequest<DocumentInfo>(
    `${DOCS_API}/${encodeURIComponent(documentId)}?fields=documentId,title`,
    accessToken,
  );
}

export async function appendText(accessToken: string, documentId: string, text: string): Promise<void> {
  await googleRequest(`${DOCS_API}/${encodeURIComponent(documentId)}:batchUpdate`, accessToken, {
    method: "POST",
    body: { requests: [{ insertText: { text, endOfSegmentLocation: {} } }] },
  });
}
