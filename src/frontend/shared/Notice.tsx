import type { ReactNode } from "react";
import { CheckIcon, WarningIcon } from "./icons";

type Tone = "error" | "success" | "info";

const TONES: Record<Tone, string> = {
  error: "bg-bad/10 text-bad",
  success: "bg-good/10 text-good",
  info: "bg-highlight",
};

// A message about what just happened, or something that needs attention.
export function Notice({ tone, id, children }: { tone: Tone; id?: string; children: ReactNode }) {
  return (
    <div
      id={id}
      role={tone === "error" ? "alert" : "status"}
      className={`notice flex items-start gap-3 rounded-lg px-4 py-3 font-medium ${TONES[tone]}`}
    >
      {tone === "success" ? <CheckIcon className="mt-0.5 h-5 w-5" /> : tone === "error" && <WarningIcon className="mt-0.5 h-5 w-5" />}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
