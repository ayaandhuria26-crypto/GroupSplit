"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Remembers the page it was pressed on, so people don't have to describe it.
export function FeedbackLink({ className }: { className?: string }) {
  const pathname = usePathname();

  return (
    <Link href={`/feedback?from=${encodeURIComponent(pathname)}`} className={className}>
      Send feedback
    </Link>
  );
}
