import type { NextRequest } from "next/server";
import { refreshSupabaseSession } from "@/backend/supabase/proxy";

export async function proxy(request: NextRequest) {
  return refreshSupabaseSession(request);
}

export const config = {
  matcher: [
    // Everything except build output, images, static files and the Python scoring,
    // which has no signed-in visitors.
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline$|api/score$|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
