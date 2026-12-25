"use client";

import { useLinkStatus } from "next/link";

// How many tasks a filter shows. While that list loads there are dots instead,
// so a press on a slow connection doesn't look like nothing happened.
export function FilterCount({ count }: { count: number }) {
  const { pending } = useLinkStatus();
  return <span className="text-sm font-medium text-muted">{pending ? "…" : count}</span>;
}
