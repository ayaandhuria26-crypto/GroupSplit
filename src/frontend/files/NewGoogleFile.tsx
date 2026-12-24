"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { makeLinkedFile } from "@/middle/files/actions";
import type { NewFileResult } from "@/middle/files/linking";
import { FILE_NAME_MAX, type FileKind } from "@/middle/files/rules";
import { GoogleDocsIcon, GoogleSlidesIcon } from "@/frontend/shared/brandIcons";
import { ChevronDownIcon } from "@/frontend/shared/icons";
import { fieldLabel, primaryButton, textInput } from "@/frontend/shared/styles";
import { animate } from "./animate";
import { MadeFile } from "./MadeFile";
import { Problem, type ProblemInfo } from "./Problem";

const LOST_CONTACT =
  "We lost contact while Google was making the file, so we can’t tell if it worked. Check the list on this page and your Google Drive before you try again.";
const OFFLINE = "You’re offline, so nothing was made. Try again once you’re back online.";

const OPTIONS = [
  { kind: "document", label: "Make a new Google Doc", Icon: GoogleDocsIcon },
  { kind: "presentation", label: "Make new Google Slides", Icon: GoogleSlidesIcon },
] as const;

type Props = { projectId: string; suggestedName: string; connectHref: string };

export function NewGoogleFile(props: Props) {
  const [openKind, setOpenKind] = useState<FileKind | null>(null);
  const list = useRef<HTMLUListElement>(null);

  // The row below the form would jump to its new place. It slides there instead,
  // at the same speed as the form rolls out (transitions.css, "Files").
  function toggle(kind: FileKind) {
    const lastRow = list.current!.lastElementChild as HTMLElement;
    const before = lastRow.offsetTop;
    flushSync(() => setOpenKind(openKind === kind ? null : kind));
    const moved = before - lastRow.offsetTop;
    animate(lastRow, [{ transform: `translateY(${moved}px)` }, { transform: "none" }], {
      duration: 160,
      easing: "ease-out",
    });
  }

  return (
    <ul ref={list} className="border-b border-border">
      {OPTIONS.map(({ kind, label, Icon }) => {
        const open = openKind === kind;
        return (
          <li key={kind} className="border-t border-border">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => toggle(kind)}
              className="flex min-h-14 w-full cursor-pointer items-center gap-3 text-left font-semibold hover:underline"
            >
              <Icon className="h-8" />
              <span className="flex-1">{label}</span>
              <ChevronDownIcon className={`h-5 w-5 text-muted motion-safe:transition-transform ${open ? "rotate-180" : ""}`} />
            </button>
            {open && <NewFileForm kind={kind} {...props} />}
          </li>
        );
      })}
    </ul>
  );
}

type MadeResult = Extract<NewFileResult, { outcome: "linked" | "not_linked" }>;

function NewFileForm({ kind, projectId, suggestedName, connectHref }: Props & { kind: FileKind }) {
  const id = useId();
  const [name, setName] = useState(suggestedName);
  const [making, setMaking] = useState(false);
  const [problem, setProblem] = useState<ProblemInfo | null>(null);
  const [made, setMade] = useState<MadeResult | null>(null);

  async function make(event: FormEvent) {
    event.preventDefault();
    if (making) return;
    if (!navigator.onLine) return setProblem({ text: OFFLINE });

    setMaking(true);
    setProblem(null);
    const result = await makeLinkedFile(projectId, kind, name).catch(() => null);
    setMaking(false);

    if (!result) return setProblem({ text: LOST_CONTACT });
    if (result.outcome === "bad_name") return setProblem({ text: result.message });
    if (result.outcome === "not_made") return setProblem({ text: result.message, code: result.problem });
    setMade(result);
  }

  if (made) {
    return (
      <MadeFile projectId={projectId} file={made.file} linkedAtOnce={made.outcome === "linked"} connectHref={connectHref} />
    );
  }

  return (
    <form onSubmit={make} className="rolls-out pb-5" noValidate>
      <label htmlFor={`${id}-name`} className={fieldLabel}>
        Name
      </label>
      <input
        id={`${id}-name`}
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={FILE_NAME_MAX}
        autoComplete="off"
        autoFocus
        aria-describedby={`${id}-help`}
        className={`${textInput} mt-1.5`}
      />
      <p id={`${id}-help`} className="mt-1.5 text-sm text-muted">
        It goes in your own Google Drive, empty and ready to write in.
      </p>
      <div role="alert" className="text-sm not-empty:mt-3">
        {problem && <Problem {...problem} connectHref={connectHref} />}
      </div>
      <button
        type="submit"
        aria-disabled={making}
        className={`${primaryButton} mt-4 w-full aria-disabled:cursor-wait aria-disabled:opacity-60`}
      >
        {making ? "Making it…" : "Make and link it"}
      </button>
    </form>
  );
}
