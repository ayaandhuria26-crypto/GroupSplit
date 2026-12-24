import { NextResponse, type NextRequest } from "next/server";
import { completeGoogleSignIn, DRIVE_SKIPPED_COOKIE, SIGN_IN_STATE_COOKIE } from "@/middle/auth/signIn";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  let target: string;
  try {
    const outcome = await completeGoogleSignIn({
      origin: request.nextUrl.origin,
      code: searchParams.get("code"),
      state: searchParams.get("state"),
      googleError: searchParams.get("error"),
      cookieValue: request.cookies.get(SIGN_IN_STATE_COOKIE)?.value,
      driveSkippedBy: request.cookies.get(DRIVE_SKIPPED_COOKIE)?.value,
    });
    target = outcome.ok ? outcome.redirectTo : `/signin?error=${outcome.reason}&next=${encodeURIComponent(outcome.next)}`;
  } catch (error) {
    console.error("Google sign-in failed:", error instanceof Error ? error.message : error);
    target = "/signin?error=exchange_failed";
  }

  const response = NextResponse.redirect(new URL(target, request.url));
  response.cookies.delete({ name: SIGN_IN_STATE_COOKIE, path: "/auth" });
  return response;
}
