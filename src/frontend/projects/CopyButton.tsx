"use client";

import { useEffect, useState } from "react";
import { CheckIcon, CopyIcon } from "@/frontend/shared/icons";
import { primaryButton, secondaryButton } from "@/frontend/shared/styles";

type CopyState = "idle" | "copied" | "failed";

export function CopyButton({ value, label, main = false }: { value: string; label: string; main?: boolean }) {
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), state === "copied" ? 2000 : 8000);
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
    <button type="button" onClick={copy} className={`${main ? primaryButton : secondaryButton} text-sm`}>
      {state === "copied" ? <CheckIcon className="h-4 w-4" /> : <CopyIcon className="h-4 w-4" />}
      <span aria-live="polite">
        {state === "copied" ? "Copied" : state === "failed" ? "Select and copy it" : label}
      </span>
    </button>
  );
}
