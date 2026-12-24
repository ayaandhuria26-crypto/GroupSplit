"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { repeatForAWhile } from "./repeatForAWhile";

// Keeps the list up to date without anyone reloading: every few seconds while
// a file waits for its first copy, and once when someone comes back to the tab.
export function RefreshFiles({ waitingIds }: { waitingIds: string[] }) {
  const router = useRouter();
  const waiting = waitingIds.join();

  useEffect(() => {
    // Without a network, router.refresh() swaps the page for the browser's
    // error screen. So first check that a tiny file from our own site arrives.
    async function refresh() {
      const answer = await fetch("/icon-192.png", { method: "HEAD", cache: "no-store" }).catch(() => null);
      if (answer?.ok) router.refresh();
    }
    function refreshOnReturn() {
      if (!document.hidden) refresh();
    }

    document.addEventListener("visibilitychange", refreshOnReturn);
    const stopRepeating = waiting ? repeatForAWhile(refresh, () => document.hidden) : undefined;
    return () => {
      document.removeEventListener("visibilitychange", refreshOnReturn);
      stopRepeating?.();
    };
  }, [router, waiting]);

  return null;
}
