import type { NextRequest } from "next/server";
import { sendToFile } from "@/middle/storage/sendToFile";
import { pdfDownloadUrl } from "@/middle/submission/download";

type Params = { params: Promise<{ token: string; fileId: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const { token, fileId } = await params;
  // With ?open the browser shows the PDF instead of saving it.
  const isDownload = !request.nextUrl.searchParams.has("open");
  // The teacher's page explains what is wrong, whatever it is.
  return sendToFile(
    request,
    () => pdfDownloadUrl(token, fileId, isDownload),
    `/t/${encodeURIComponent(token)}?download=failed#files`,
  );
}
