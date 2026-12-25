"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { refreshIfOnline } from "@/frontend/shared/refreshIfOnline";

const EVERY_MS = 10_000;
// Nobody is looking anymore, even if the page is still open.
const UNTOUCHED_MS = 10 * 60_000;

// Brings in what the others changed, so a group can split its work together,
// everyone on their own phone.
export function KeepFresh() {
  const router = useRouter();

  useEffect(() => {
    let touchedAt = Date.now();
    const touch = () => {
      touchedAt = Date.now();
    };
    const refresh = () => {
      if (!document.hidden && Date.now() - touchedAt < UNTOUCHED_MS) refreshIfOnline(router);
    };
    const comeBack = () => {
      touch();
      refresh();
    };

    const timer = setInterval(refresh, EVERY_MS);
    document.addEventListener("visibilitychange", comeBack);
    document.addEventListener("pointerdown", touch);
    document.addEventListener("keydown", touch);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", comeBack);
      document.removeEventListener("pointerdown", touch);
      document.removeEventListener("keydown", touch);
    };
  }, [router]);

  return null;
}
