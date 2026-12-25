import type { NextRequest } from "next/server";
import { sendToFile } from "@/middle/storage/sendToFile";
import { teacherUploadUrl } from "@/middle/submission/download";

type Params = { params: Promise<{ token: string; uploadId: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const { token, uploadId } = await params;
  // The teacher's page explains what is wrong, whatever it is.
  return sendToFile(request, () => teacherUploadUrl(token, uploadId), `/t/${encodeURIComponent(token)}?download=failed#files`);
}
