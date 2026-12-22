"use client";

import { useEffect, useState } from "react";
import { secondaryButton } from "@/frontend/shared/styles";

type CopyState = "idle" | "copied" | "failed";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      // Clipboard access can be blocked (older browsers, some school devices).
      setState("failed");
    }
  }

  return (
    <button type="button" onClick={copy} className={`${secondaryButton} shrink-0 px-4 py-2 text-sm`}>
      <span aria-live="polite">
        {state === "copied" ? "Copied" : state === "failed" ? "Select and copy it" : label}
      </span>
    </button>
  );
}
