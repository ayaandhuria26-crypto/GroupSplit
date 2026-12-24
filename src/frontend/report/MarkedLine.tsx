import type { ReactNode } from "react";
import { listOf } from "@/middle/tasks/names";
import type { ReportView, TextPiece } from "@/middle/report/types";
import { personClass } from "@/frontend/shared/people";
import { runsOf, type Run } from "./markedText";

type Writers = ReportView["writers"];

const GREY = personClass(-1);
// For screen readers, and on paper, where the colours may be missing.
const HIDDEN_NAME = "sr-only print:not-sr-only print:text-[0.75em] print:font-bold";
// Grey can be anybody, so there the name is always next to it.
const nameClass = (color: string | null) => (color === GREY ? "text-sm font-bold" : HIDDEN_NAME);

export function namesOf(ids: string[], writers: Writers): string {
  return listOf(ids.map((id) => writers[id].name), ids.length);
}

// One paragraph, with everybody's words in their colour. When somebody is
// picked, only that person's words keep theirs.
export function MarkedLine({ line, writers, picked }: { line: TextPiece[]; writers: Writers; picked: string | null }) {
  return runsOf(line).map((run, i) => (
    <span key={i}>
      {i > 0 && " "}
      <MarkedRun run={run} writers={writers} isMuted={picked !== null && !run.by.includes(picked)} />
    </span>
  ));
}

function MarkedRun({ run: { by, pieces }, writers, isMuted }: { run: Run; writers: Writers; isMuted: boolean }) {
  const text = (
    <>
      <span className={nameClass(colorOf(by, writers))}>{namesOf(by, writers)}: </span>
      {pieces.map(({ text, edited }, i) => (
        <span key={i}>
          {i > 0 && " "}
          {edited.length > 0 ? (
            <>
              <Edited editors={edited} writers={writers}>
                {text}
              </Edited>
              <span className={nameClass(personClass(writers[edited[0]].index))}> (edited by {namesOf(edited, writers)})</span>
            </>
          ) : (
            text
          )}
        </span>
      ))}
    </>
  );

  if (isMuted) return <span className="text-muted">{text}</span>;
  return (
    <Mark by={by} writers={writers}>
      {text}
    </Mark>
  );
}

// Null when nobody in the group wrote it. Three people at once don't fit in one
// mark, and a big group has more people than colours: both are grey.
function colorOf(by: string[], writers: Writers): string | null {
  const members = by.filter((id) => writers[id].index >= 0);
  if (members.length === 0) return null;
  return by.length > 2 ? GREY : personClass(writers[members[0]].index);
}

export function Mark({ by, writers, children }: { by: string[]; writers: Writers; children: ReactNode }) {
  const color = colorOf(by, writers);
  if (!color) return children;

  const title = namesOf(by, writers);
  if (by.length !== 2) {
    return (
      <span title={title} className={`marked sweep-view ${color}`}>
        <span className="pen">{children}</span>
      </span>
    );
  }

  // Two people share it: one colour on top, the other below. Somebody outside
  // the group has no colour, so their half stays empty.
  const second = by.filter((id) => writers[id].index >= 0).at(1);
  const otherColor = second ? `${personClass(writers[second].index)} [--other-person:var(--person)]` : "[--other-person:var(--background)]";
  return (
    <span className={otherColor}>
      <span title={title} className={`marked-half sweep-view ${color}`}>
        <span className="pen">{children}</span>
      </span>
    </span>
  );
}

// A word that someone else changed has a line in that person's colour.
export function Edited({ editors, writers, children }: { editors: string[]; writers: Writers; children: ReactNode }) {
  return (
    <span
      title={`Edited by ${namesOf(editors, writers)}`}
      className={`underline decoration-(--person) decoration-4 underline-offset-4 ${personClass(writers[editors[0]].index)}`}
    >
      {children}
    </span>
  );
}
