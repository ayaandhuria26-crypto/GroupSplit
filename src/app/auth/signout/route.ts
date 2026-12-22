import { NextResponse, type NextRequest } from "next/server";
import { isSameOriginPost } from "@/middle/auth/requests";
import { signOut } from "@/middle/auth/signIn";

export async function POST(request: NextRequest) {
  if (!isSameOriginPost(request)) return new NextResponse("Forbidden", { status: 403 });

  await signOut();
  // 303 turns the POST into a GET on the landing page.
  return NextResponse.redirect(new URL("/", request.url), 303);
}
