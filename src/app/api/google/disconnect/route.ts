import { NextResponse, type NextRequest } from "next/server";
import { isSameOriginPost } from "@/middle/auth/requests";
import { getSessionUser } from "@/middle/auth/session";
import { disconnectDrive } from "@/middle/google/driveConnection";

export async function POST(request: NextRequest) {
  if (!isSameOriginPost(request)) return new NextResponse("Forbidden", { status: 403 });

  const user = await getSessionUser();
  if (!user) return NextResponse.redirect(new URL("/signin?next=%2Fconnectors", request.url), 303);

  try {
    await disconnectDrive(user.id);
  } catch (error) {
    console.error("Drive disconnect failed:", error instanceof Error ? error.message : error);
    return NextResponse.redirect(new URL("/connectors?drive=unavailable", request.url), 303);
  }

  return NextResponse.redirect(new URL("/connectors?drive=disconnected", request.url), 303);
}
