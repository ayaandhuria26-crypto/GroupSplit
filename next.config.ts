import path from "node:path";
import type { NextConfig } from "next";

// The cookies of somebody who is signed in. Supabase names them after the
// database: https://abc.supabase.co gives sb-abc-auth-token. A long one is cut
// into parts, and the first part ends in .0.
const database = process.env.NEXT_PUBLIC_SUPABASE_URL?.split(/[/.:]+/)[1];
const sessionCookies = [`sb-${database}-auth-token`, `sb-${database}-auth-token.0`];

const nextConfig: NextConfig = {
  // google-test/ has its own package-lock.json; pin the root so Next doesn't guess.
  turbopack: { root: path.resolve(".") },
  outputFileTracingRoot: path.resolve("."),
  // Don't generate AGENTS.md (instructions for AI coding tools) on `next dev`.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // Uploads go through a form. Vercel takes at most 4.5 MB.
    serverActions: { bodySizeLimit: "4.5mb" },
    // A form that is sent without internet waits and goes out once it's back,
    // instead of losing what somebody typed. OfflineBar.tsx tells them.
    useOffline: true,
  },
  poweredByHeader: false,
  // The first page is the same for everybody, so this sends people who are
  // signed in to their projects. "next-action" is a button on that page, pressed
  // by somebody who has signed in since it was opened.
  async redirects() {
    return sessionCookies.map((key) => ({
      source: "/",
      has: [{ type: "cookie" as const, key }],
      missing: [{ type: "header" as const, key: "next-action" }],
      destination: "/projects",
      permanent: false,
    }));
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Other websites can't show GroupSplit inside theirs.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        // Search engines have to forget the teacher's link and the PDFs behind it.
        source: "/t/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
