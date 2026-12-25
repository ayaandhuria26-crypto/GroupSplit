"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { markSeenAction } from "@/middle/chat/actions";
import { refreshIfOnline } from "@/frontend/shared/refreshIfOnline";

// When somebody just wrote, an answer can come any moment.
const JUST_NOW_MS = 3 * 60_000;
const BUSY_MS = 4_000;
const QUIET_MS = 10_000;

// Brings in new messages while someone looks at the chat, and tells the others
// that these were read.
export function KeepChatFresh({
  projectId,
  newestAt,
  toMarkSeen,
}: {
  projectId: string;
  newestAt: string | undefined;
  toMarkSeen: string | null;
}) {
  const router = useRouter();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      if (!document.hidden) refreshIfOnline(router);
      clearTimeout(timer);
      const isBusy = newestAt !== undefined && Date.now() - Date.parse(newestAt) < JUST_NOW_MS;
      timer = setTimeout(refresh, isBusy ? BUSY_MS : QUIET_MS);
    }
    timer = setTimeout(refresh, BUSY_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router, newestAt]);

  // A chat that was loaded in a tab in the background hasn't been read yet.
  useEffect(() => {
    if (toMarkSeen === null) return;
    const markSeen = () => {
      if (!document.hidden) markSeenAction(projectId, toMarkSeen).catch(() => {});
    };
    markSeen();
    document.addEventListener("visibilitychange", markSeen);
    return () => document.removeEventListener("visibilitychange", markSeen);
  }, [projectId, toMarkSeen]);

  return null;
}
