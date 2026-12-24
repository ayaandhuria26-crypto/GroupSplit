"use client";

import { useEffect, useRef, useState } from "react";
import { linkPickedFiles } from "@/middle/files/actions";
import type { NewFile } from "@/middle/files/linking";
import { summarizeLinks } from "@/middle/files/linkSummary";
import { CheckIcon, WarningIcon } from "@/frontend/shared/icons";
import { smallPrimaryButton, textLink } from "@/frontend/shared/styles";
import { CANT_REACH_US, Problem, type ProblemInfo } from "./Problem";

// Shown once Google has made the file. If only the linking failed, trying again
// links this same file and never makes a second one.
export function MadeFile({
  projectId,
  file,
  linkedAtOnce,
  connectHref,
}: {
  projectId: string;
  file: NewFile;
  linkedAtOnce: boolean;
  connectHref: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [linked, setLinked] = useState(linkedAtOnce);
  const [linking, setLinking] = useState(false);
  const [problem, setProblem] = useState<ProblemInfo | null>(null);

  // The form that had the keyboard focus is gone, so this takes it over.
  useEffect(() => box.current?.focus(), [linked]);

  async function linkAgain() {
    if (linking) return;
    setLinking(true);
    setProblem(null);
    const result = await linkPickedFiles(projectId, [file.id]).catch(() => null);
    setLinking(false);

    if (!result) return setProblem({ text: CANT_REACH_US });
    if (!result.ok) return setProblem({ text: result.message, code: result.problem });
    const stillNot = result.files[0].problem;
    if (stillNot === null || stillNot === "already_linked") return setLinked(true);
    const [{ text, fix }] = summarizeLinks([{ name: file.title, problem: stillNot }]);
    setProblem({ text: `${text} ${fix}` });
  }

  return (
    <div ref={box} tabIndex={-1} className="pb-5 break-words outline-none">
      {linked ? (
        <>
          <p className="flex items-start gap-2 font-semibold text-good">
            <CheckIcon className="mt-0.5 h-5 w-5" />
            <span className="min-w-0">Made and linked “{file.title}”.</span>
          </p>
          <p className="mt-2 mb-4">
            Only you can open it so far. In Google, press <strong>Share</strong> and give your group edit access.
          </p>
          <a href={file.openUrl} target="_blank" rel="noopener noreferrer" className={smallPrimaryButton}>
            Open it in Google
          </a>
        </>
      ) : (
        <>
          <p className="flex items-start gap-2 font-semibold text-bad">
            <WarningIcon className="mt-0.5 h-5 w-5" />
            <span className="min-w-0">“{file.title}” is in your Google Drive, but it isn’t linked here yet.</span>
          </p>
          <div role="alert" className="text-sm not-empty:mt-3">
            {problem && <Problem {...problem} connectHref={connectHref} />}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            <button
              type="button"
              onClick={linkAgain}
              aria-disabled={linking}
              className={`${smallPrimaryButton} aria-disabled:cursor-wait aria-disabled:opacity-60`}
            >
              {linking ? "Linking…" : "Link it now"}
            </button>
            <a href={file.openUrl} target="_blank" rel="noopener noreferrer" className={`${textLink} py-2.5 text-sm`}>
              Open it in Google
            </a>
          </div>
        </>
      )}
    </div>
  );
}
