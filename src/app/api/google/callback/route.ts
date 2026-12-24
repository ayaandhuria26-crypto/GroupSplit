import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/middle/auth/session";
import { DRIVE_STATE_COOKIE, finishDriveConnect } from "@/middle/google/driveConnection";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.redirect(new URL("/signin?next=%2Fconnectors", request.url));

  const { searchParams } = request.nextUrl;
  let target: string;

  try {
    const result = await finishDriveConnect({
      user,
      origin: request.nextUrl.origin,
      code: searchParams.get("code"),
      state: searchParams.get("state"),
      googleError: searchParams.get("error"),
      cookieValue: request.cookies.get(DRIVE_STATE_COOKIE)?.value,
    });

    if (!result.ok) target = `/connectors?drive=${result.reason}&next=${encodeURIComponent(result.next)}`;
    else target = result.next === "/connectors" ? "/connectors?drive=connected" : result.next;
  } catch (error) {
    console.error("Drive connection failed:", error instanceof Error ? error.message : error);
    target = "/connectors?drive=unavailable";
  }

  const response = NextResponse.redirect(new URL(target, request.url));
  response.cookies.delete({ name: DRIVE_STATE_COOKIE, path: "/api/google" });
  return response;
}
