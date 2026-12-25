"use client";

import { secondaryButton } from "@/frontend/shared/styles";

export function PrintButton({ className = "" }: { className?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={`${secondaryButton} print:hidden ${className}`}>
      Print or save as PDF
    </button>
  );
}
