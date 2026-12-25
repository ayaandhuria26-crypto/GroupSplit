import type { NextRequest } from "next/server";
import { sendToFile } from "@/middle/storage/sendToFile";
import { uploadUrl } from "@/middle/uploads/open";

type Params = { params: Promise<{ id: string; uploadId: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const { id, uploadId } = await params;
  return sendToFile(request, () => uploadUrl(id, uploadId), `/projects/${encodeURIComponent(id)}/files`);
}
