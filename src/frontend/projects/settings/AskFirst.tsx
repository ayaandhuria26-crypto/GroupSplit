import type { ReactNode } from "react";
import { smallButton } from "@/frontend/shared/styles";

// A button that opens what will happen, with the real button inside.
// <details> works even before the page's scripts load.
export function AskFirst({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group/ask">
      <summary className={`${smallButton} list-none group-open/ask:rounded-b-none [&::-webkit-details-marker]:hidden`}>
        <span className="group-open/ask:hidden">{label}</span>
        <span className="hidden group-open/ask:inline">Never mind</span>
      </summary>
      <div className="rounded-xl rounded-tl-none bg-surface p-5">{children}</div>
    </details>
  );
}
