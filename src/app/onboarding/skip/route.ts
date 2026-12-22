import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/middle/auth/redirects";
import { isSameOriginPost } from "@/middle/auth/requests";
import { DRIVE_SKIPPED_COOKIE } from "@/middle/auth/signIn";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export async function POST(request: NextRequest) {
  if (!isSameOriginPost(request)) return new NextResponse("Forbidden", { status: 403 });

  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  const response = NextResponse.redirect(new URL(next, request.url), 303);

  // Remembers the choice so later sign-ins go straight to the app.
  // Drive can still be connected any time from /connectors.
  response.cookies.set(DRIVE_SKIPPED_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
  });
  return response;
}
