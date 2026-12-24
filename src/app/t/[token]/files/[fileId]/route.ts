import { NextResponse, type NextRequest } from "next/server";
import { pdfDownloadUrl } from "@/middle/submission/download";

type Params = { params: Promise<{ token: string; fileId: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const { token, fileId } = await params;

  let url: string | null = null;
  try {
    url = await pdfDownloadUrl(token, fileId);
  } catch (error) {
    console.error("A PDF could not be opened:", error instanceof Error ? error.message : error);
  }

  // The teacher's page explains what is wrong, whatever it is.
  const back = `/t/${encodeURIComponent(token)}?download=failed#files`;
  const response = NextResponse.redirect(url ?? new URL(back, request.url));
  // The address stops working after a minute, so nothing may remember it.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
