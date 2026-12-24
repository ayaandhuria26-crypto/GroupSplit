"use client";

import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { primaryButton } from "@/frontend/shared/styles";

// A button-shaped link to Google. It says it's working, because Google's page
// can take a few seconds to open on slow wifi.
export function GoogleLink({ href, className = "", children }: { href: string; className?: string; children: ReactNode }) {
  const [opening, setOpening] = useState(false);

  // The Back button can bring this page back exactly as it was left.
  useEffect(() => {
    const reset = () => setOpening(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  function handleClick(event: MouseEvent) {
    const opensNewTab = event.ctrlKey || event.metaKey || event.shiftKey;
    if (!opensNewTab) setOpening(true);
  }

  // A plain link: the route behind it sets a cookie and sends people to Google.
  return (
    <a href={href} onClick={handleClick} className={`${primaryButton} ${className}`}>
      {opening ? <span role="status">Opening Google…</span> : children}
    </a>
  );
}
