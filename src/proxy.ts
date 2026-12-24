import type { NextRequest } from "next/server";
import { refreshSupabaseSession } from "@/backend/supabase/proxy";

export async function proxy(request: NextRequest) {
  return refreshSupabaseSession(request);
}

export const config = {
  matcher: [
    // Everything except build output, images and static files.
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline$|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
