import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/middle/auth/redirects";
import { SIGN_IN_STATE_COOKIE, SIGN_IN_STATE_MAX_AGE_SECONDS, startGoogleSignIn } from "@/middle/auth/signIn";

export async function GET(request: NextRequest) {
  const next = request.nextUrl.searchParams.get("next");

  let started;
  try {
    started = startGoogleSignIn(request.nextUrl.origin, next);
  } catch (error) {
    console.error("Google sign-in could not start:", error instanceof Error ? error.message : error);
    const back = `/signin?error=start_failed&next=${encodeURIComponent(safeNextPath(next))}`;
    return NextResponse.redirect(new URL(back, request.url));
  }

  const response = NextResponse.redirect(started.url);
  response.cookies.set(SIGN_IN_STATE_COOKIE, started.cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/auth",
    maxAge: SIGN_IN_STATE_MAX_AGE_SECONDS,
  });
  return response;
}
