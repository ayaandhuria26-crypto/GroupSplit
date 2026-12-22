import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // google-test/ has its own package-lock.json; pin the root so Next doesn't guess.
  turbopack: { root: path.resolve(".") },
  outputFileTracingRoot: path.resolve("."),
  // Don't generate AGENTS.md (instructions for AI coding tools) on `next dev`.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
