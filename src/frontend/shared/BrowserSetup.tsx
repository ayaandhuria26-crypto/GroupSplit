"use client";

import { useEffect } from "react";
// The browser's offer to install the site can come on any page, also one
// without the account menu, so the code that waits for it is loaded everywhere.
import "./InstallAppItem";

// Starts public/sw.js, which shows the offline page when there is no internet.
export function BrowserSetup() {
  useEffect(() => {
    // Not while building the site, where files change all the time.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;

    // Everything else works without it, so a failure needs no message.
    navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
  }, []);

  return null;
}
