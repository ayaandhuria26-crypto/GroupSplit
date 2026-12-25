"use client";

import { useLinkStatus } from "next/link";

// Marks the conversation someone just chose while it is loading. It has to stand
// inside the link.
export function WhileOpening() {
  const { pending } = useLinkStatus();
  return pending && <span className="absolute inset-0 rounded-lg bg-surface motion-safe:animate-pulse" />;
}
