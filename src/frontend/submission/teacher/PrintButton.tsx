"use client";

import { secondaryButton } from "@/frontend/shared/styles";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={`${secondaryButton} print:hidden`}>
      Print or save as PDF
    </button>
  );
}
