import { NextResponse, type NextRequest } from "next/server";
import { isSameOriginPost } from "@/middle/auth/requests";
import { isSessionCookie, signOut } from "@/middle/auth/signIn";

export async function POST(request: NextRequest) {
  if (!isSameOriginPost(request)) return new NextResponse("Forbidden", { status: 403 });

  try {
    await signOut();
  } catch (error) {
    console.error("Sign-out failed:", error instanceof Error ? error.message : error);
  }

  // 303 turns the POST into a GET on the landing page.
  const response = NextResponse.redirect(new URL("/", request.url), 303);
  for (const { name } of request.cookies.getAll()) {
    if (isSessionCookie(name)) response.cookies.delete(name);
  }
  return response;
}
