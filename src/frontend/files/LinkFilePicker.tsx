"use client";

import { useRef, useState } from "react";
import { linkPickedFiles, startPickerSession } from "@/middle/files/actions";
import { summarizeLinks, type ResultLine } from "@/middle/files/linkSummary";
import { CheckIcon, WarningIcon } from "@/frontend/shared/icons";
import { primaryButton } from "@/frontend/shared/styles";
import { pickGoogleFiles, warmUpPicker } from "./googlePicker";
import { CANT_REACH_US, Problem, type ProblemInfo } from "./Problem";

const LIST_BLOCKED =
  "Google’s file list didn’t open. An ad blocker or your school’s network may be blocking it. Try again, or try another browser or network.";
const NOTHING_PICKED =
  "Nothing was linked. If Google’s list stayed empty, an ad blocker or your school’s network may be blocking it.";

type State =
  | { step: "ready"; note?: string }
  | { step: "busy"; text: string }
  | { step: "answered"; lines: ResultLine[] }
  | { step: "failed"; problem: ProblemInfo };

export function LinkFilePicker({ projectId, connectHref }: { projectId: string; connectHref: string }) {
  const button = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<State>({ step: "ready" });
  const busy = state.step === "busy";

  const fail = (problem: ProblemInfo) => setState({ step: "failed", problem });

  async function pickAndLink() {
    if (busy) return;
    setState({ step: "busy", text: "Opening Google Drive…" });
    warmUpPicker();

    const session = await startPickerSession(projectId).catch(() => null);
    if (!session) return fail({ text: CANT_REACH_US });
    if (!session.ok) return fail({ text: session.message, code: session.problem });

    setState({ step: "busy", text: "Pick your files in Google’s window. If it stays empty, press Escape." });
    const picked = await pickGoogleFiles(session).catch(() => null);
    button.current?.focus();
    if (!picked) return fail({ text: LIST_BLOCKED });
    if (picked.length === 0) return setState({ step: "ready", note: NOTHING_PICKED });

    setState({ step: "busy", text: picked.length === 1 ? "Checking your file…" : `Checking ${picked.length} files…` });
    const result = await linkPickedFiles(
      projectId,
      picked.map((file) => file.id),
    ).catch(() => null);
    if (!result) return fail({ text: CANT_REACH_US });
    if (!result.ok) return fail({ text: result.message, code: result.problem });

    const pickedNames = new Map(picked.map((file) => [file.id, file.name]));
    const outcomes = result.files.map(({ id, title, problem }) => ({
      name: title ?? pickedNames.get(id) ?? "Untitled file",
      problem,
    }));
    setState({ step: "answered", lines: summarizeLinks(outcomes) });
  }

  return (
    <div>
      {/* aria-disabled instead of disabled: a disabled button would lose the keyboard focus. */}
      <button
        ref={button}
        type="button"
        onClick={pickAndLink}
        aria-disabled={busy}
        className={`${primaryButton} w-full aria-disabled:cursor-wait aria-disabled:opacity-60`}
      >
        Link a Google file
      </button>

      <div aria-live="polite" className="grid gap-3 not-empty:mt-4">
        {state.step === "ready" && state.note && <p className="text-sm text-muted">{state.note}</p>}
        {state.step === "busy" && <p className="text-muted">{state.text}</p>}
        {state.step === "answered" && state.lines.map((line) => <Result key={line.text} {...line} />)}
        {state.step === "failed" && <Problem {...state.problem} connectHref={connectHref} />}
      </div>
    </div>
  );
}

const TONES = { good: "text-good", plain: "", problem: "text-bad" };

function Result({ tone, text, fix }: ResultLine) {
  return (
    <div className="flex items-start gap-2">
      {tone === "good" && <CheckIcon className="mt-0.5 h-5 w-5 text-good" />}
      {tone === "problem" && <WarningIcon className="mt-0.5 h-5 w-5 text-bad" />}
      <div className="min-w-0 break-words">
        <p className={`font-semibold ${TONES[tone]}`}>{text}</p>
        {fix && <p className="text-sm">{fix}</p>}
      </div>
    </div>
  );
}
