"use client";

import { useOffline } from "next/offline";
import { useEffect, useState } from "react";

// While the internet is gone, Next.js keeps what people send or open and tries
// again by itself (useOffline in next.config.ts). Without this line the page
// would only look stuck.
export function OfflineBar() {
  const offline = useOffline();
  const [shown, setShown] = useState(false);

  // Many gaps are over within a second, and those need no message.
  useEffect(() => {
    const timer = setTimeout(() => setShown(offline), offline ? 1000 : 0);
    return () => clearTimeout(timer);
  }, [offline]);

  // The empty box is always there: screen readers read out what changes inside
  // a box they already know.
  return (
    <div role="status" className="sticky top-0 z-40 print:hidden">
      {shown && (
        <p className="bg-foreground px-4 py-2.5 text-center text-sm font-semibold text-balance text-background">
          You&rsquo;re offline. What you send goes out later.
        </p>
      )}
    </div>
  );
}
