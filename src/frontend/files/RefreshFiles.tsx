"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { refreshIfOnline } from "@/frontend/shared/refreshIfOnline";
import { repeatForAWhile } from "./repeatForAWhile";

// Keeps the list up to date without anyone reloading: every few seconds while
// a file waits for its first copy, and once when someone comes back to the tab.
export function RefreshFiles({ waitingIds }: { waitingIds: string[] }) {
  const router = useRouter();
  const waiting = waitingIds.join();

  useEffect(() => {
    const refresh = () => refreshIfOnline(router);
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
