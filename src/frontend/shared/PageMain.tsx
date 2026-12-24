"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

// The address this tab was opened at, and whether a link was followed since.
let openedAt: string | null = null;
let followedLink = false;

// Following a link removes the old page, and the link that had the focus with
// it. The new page then takes the focus, so the Tab key and screen readers
// carry on from here and not from the very top.
export function PageMain({ id, children }: { id: string; children: ReactNode }) {
  const pathname = usePathname();
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    openedAt ??= pathname;
    if (pathname !== openedAt) followedLink = true;

    // A field that asked for the focus itself keeps it.
    const focusWasLost = document.activeElement === document.body;
    if (followedLink && focusWasLost) main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <main ref={main} id={id} tabIndex={-1} className="flex flex-1 flex-col outline-none">
      {children}
    </main>
  );
}
