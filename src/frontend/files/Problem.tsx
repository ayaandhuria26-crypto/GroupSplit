import type { ActionProblem } from "@/middle/files/rules";
import { textLink } from "@/frontend/shared/styles";

export type ProblemInfo = { text: string; code?: ActionProblem };

export const CANT_REACH_US = "We couldn’t reach GroupSplit. Check your internet connection and try again.";

// What went wrong, with the way to Google when (re)connecting is what fixes it.
export function Problem({ text, code, connectHref }: ProblemInfo & { connectHref: string }) {
  const link =
    code === "not_connected" ? "Connect Google Drive" : code === "reconnect" ? "Reconnect Google Drive" : null;
  return (
    <p className="font-semibold text-bad">
      {text}
      {link && (
        <>
          {" "}
          <a href={connectHref} className={textLink}>
            {link}
          </a>
        </>
      )}
    </p>
  );
}
