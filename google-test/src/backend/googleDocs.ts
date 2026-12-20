import { googleRequest } from "./googleClient.ts";

export type DocumentInfo = {
  documentId: string;
  title: string;
};

export function getDocument(accessToken: string, documentId: string): Promise<DocumentInfo> {
  return googleRequest<DocumentInfo>(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}?fields=documentId,title`,
    accessToken,
  );
}
