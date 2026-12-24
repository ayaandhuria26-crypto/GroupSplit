import { NextResponse, type NextRequest } from "next/server";
import { withNext } from "@/middle/auth/redirects";
import { getSessionUser } from "@/middle/auth/session";
import { beginDriveConnect, DRIVE_STATE_COOKIE, DRIVE_STATE_MAX_AGE_SECONDS } from "@/middle/google/driveConnection";

export async function GET(request: NextRequest) {
  const next = request.nextUrl.searchParams.get("next");
  const user = await getSessionUser();
  if (!user) return NextResponse.redirect(new URL(withNext("/signin", next ?? "/connectors"), request.url));

  let started;
  try {
    started = await beginDriveConnect(user, request.nextUrl.origin, next);
  } catch (error) {
    console.error("Drive connection could not start:", error instanceof Error ? error.message : error);
    return NextResponse.redirect(new URL("/connectors?drive=unavailable", request.url));
  }
  if (!started) return NextResponse.redirect(new URL("/connectors?drive=demo", request.url));

  const response = NextResponse.redirect(started.url);
  // The callback compares this with the state Google sends back, so a forged
  // callback link can't attach someone else's Drive to this account.
  response.cookies.set(DRIVE_STATE_COOKIE, started.cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/google",
    maxAge: DRIVE_STATE_MAX_AGE_SECONDS,
  });
  return response;
}
