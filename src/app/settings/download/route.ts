import { NextResponse, type NextRequest } from "next/server";
import { loadMyData } from "@/middle/account/service";
import { isSameOriginPost } from "@/middle/auth/requests";
import { getSessionUser } from "@/middle/auth/session";

export async function POST(request: NextRequest) {
  if (!isSameOriginPost(request)) return new NextResponse("Forbidden", { status: 403 });

  const user = await getSessionUser();
  if (!user) return NextResponse.redirect(new URL("/signin?next=%2Fsettings", request.url), 303);

  let data;
  try {
    data = await loadMyData(user);
  } catch (error) {
    console.error("Data download failed:", error instanceof Error ? error.message : error);
    return NextResponse.redirect(new URL("/settings?download=failed", request.url), 303);
  }

  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="groupsplit-my-data.json"',
      // No shared computer or proxy may keep a copy of someone's data.
      "Cache-Control": "no-store",
    },
  });
}
