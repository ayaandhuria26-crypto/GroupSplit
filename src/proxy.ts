import type { NextRequest } from "next/server";
import { refreshSupabaseSession } from "@/backend/supabase/proxy";

const isDevelopment = process.env.NODE_ENV === "development";

// Runs before every page: keeps the visitor signed in, and tells the browser
// what the page may load.
export async function proxy(request: NextRequest) {
  const policy = securityPolicy(btoa(crypto.randomUUID()));

  // Next.js reads the number from here and puts it on its own scripts.
  request.headers.set("Content-Security-Policy-Report-Only", policy);
  // Tells a page that somebody really opens it. See the matcher below.
  request.headers.set("x-visit", "1");

  const response = await refreshSupabaseSession(request);
  response.headers.set("Content-Security-Policy-Report-Only", policy);
  return response;
}

// Every visit gets its own random number, and only scripts that carry it run.
// So if somebody ever sneaks a script into a page, the browser ignores it.
function securityPolicy(nonce: string): string {
  return [
    "default-src 'self'",
    // "strict-dynamic": what a trusted script loads is trusted too. Google's
    // file picker works like that. The address is for browsers that don't know it.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://apis.google.com${isDevelopment ? " 'unsafe-eval'" : ""}`,
    // Bars get their length from a style on the element itself.
    "style-src 'self' 'unsafe-inline'",
    // Photos that a group adds come from the storage of our database.
    `img-src 'self' data: blob: ${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""}`,
    "frame-src https://docs.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export const config = {
  matcher: [
    {
      // Everything except the first page, build output, images, static files and the
      // Python scoring. Those are the same for everybody.
      source:
        "/((?!$|_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline$|api/score$|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
      // Links on the screen get their page ready ahead of time. That only brings the
      // loading page, so asking the database who it is for would be wasted.
      missing: [{ type: "header", key: "next-router-prefetch" }],
    },
  ],
};
