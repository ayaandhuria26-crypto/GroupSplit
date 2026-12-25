"use client";

import { Fragment, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { ReportFileView, ReportPerson, ReportView } from "@/middle/report/types";
import { GoogleDocsIcon, GoogleSlidesIcon } from "@/frontend/shared/brandIcons";
import { personClass } from "@/frontend/shared/people";
import { sectionHeading, smallButton } from "@/frontend/shared/styles";
import { Edited, Mark, MarkedLine, namesOf } from "./MarkedLine";
import { partsOf, slideAbove, wordsBy } from "./markedText";
import { counted } from "./sentences";

type Writers = ReportView["writers"];

// The rest of a long text is folded away, so a phone doesn't have to scroll
// through all of it to get to the next file.
const MOST_WORDS = 250;

// The text of every linked file, marked by who wrote it. Picking a name leaves
// only that person's words marked, in all the files at once.
export function MarkedFiles({ files, people, writers }: Pick<ReportView, "files" | "people" | "writers">) {
  const [picked, setPicked] = useState<string | null>(null);
  const cards = useRef<HTMLDivElement>(null);

  function pick(person: string | null) {
    const reading = Array.from(cards.current?.children ?? []).find((card) => card.getBoundingClientRect().bottom > 100);
    flushSync(() => setPicked(person));
    // Other paragraphs are on the page now, so go back to where this file starts.
    if (reading && reading.getBoundingClientRect().top < 0) reading.scrollIntoView();
  }

  return (
    <section aria-labelledby="text-heading" id="marked-text" className="scroll-mt-6">
      <h2 id="text-heading" className={sectionHeading}>
        Who wrote which words
      </h2>
      <p className="mt-2 text-muted print:hidden">Pick a name to see only that person&rsquo;s words.</p>

      <div className="mt-4 lg:mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-x-12">
        <div className="contents lg:sticky lg:top-6 lg:order-last lg:block">
          <NamePicker people={people} picked={picked} onPick={pick} />
          <Legend files={files} writers={writers} />
        </div>
        <div ref={cards} className="mt-6 grid grid-cols-1 gap-8 lg:mt-0 print:block print:[&>*+*]:mt-8">
          {files.map((file) => (
            <MarkedFile key={file.id} file={file} writers={writers} picked={picked} />
          ))}
        </div>
      </div>
    </section>
  );
}

// On a phone the names stay at the top while the text scrolls past, and with
// many people they scroll sideways.
function NamePicker({
  people,
  picked,
  onPick,
}: {
  people: ReportPerson[];
  picked: string | null;
  onPick: (person: string | null) => void;
}) {
  const button = "min-h-11 shrink-0 grow cursor-pointer rounded px-2 text-left text-sm font-bold lg:px-3 lg:text-base";

  return (
    <div
      role="group"
      aria-label="Whose words to show"
      className="sticky top-0 z-10 -mx-4 flex gap-0.5 overflow-x-auto bg-background px-4 py-2 [scrollbar-width:none] sm:-mx-8 sm:px-8 lg:static lg:mx-0 lg:grid lg:gap-1 lg:overflow-visible lg:p-0 print:hidden"
    >
      <button
        type="button"
        aria-pressed={picked === null}
        onClick={() => onPick(null)}
        className={`${button} ${picked === null ? "bg-foreground text-background" : "bg-surface"}`}
      >
        Everyone
      </button>
      {people.map(({ id, shortName, index, words }) => (
        <button
          key={id}
          type="button"
          aria-pressed={picked === id}
          onClick={() => onPick(picked === id ? null : id)}
          className={`${button} flex items-center justify-between gap-3 ${personClass(index)} ${
            picked === null || picked === id ? "bg-(--person) text-ink" : "bg-(--person)/25"
          }`}
        >
          <span className="max-w-40 truncate lg:max-w-none">{shortName}</span>
          <span className="hidden shrink-0 text-sm font-semibold lg:inline">{counted(words.wrote, "word")}</span>
        </button>
      ))}
    </div>
  );
}

// Explains only the marks that are in these files.
function Legend({ files, writers }: { files: ReportFileView[]; writers: Writers }) {
  const pieces = files.flatMap(({ text }) => text.flat());
  const together = pieces.find(({ by }) => by.length === 2 && by.every((id) => writers[id].index >= 0));
  const editors = pieces.find(({ edited }) => edited.length > 0)?.edited;
  const isAnyUnmarked = pieces.some(({ by }) => by.every((id) => writers[id].index < 0));

  return (
    <ul className="mt-3 grid break-inside-avoid gap-2 text-sm text-muted lg:mt-5">
      {together && (
        <li>
          Two colors, like{" "}
          <span className="text-foreground">
            <Mark by={together.by} writers={writers}>
              {namesOf(together.by, writers)}
            </Mark>
          </span>
          : they typed at the same moment, so each gets half.
        </li>
      )}
      {editors && (
        <li>
          A line, like{" "}
          <span className="text-foreground">
            <Edited editors={editors} writers={writers}>
              {namesOf(editors, writers)}
            </Edited>
          </span>
          : that person changed a word that someone else wrote.
        </li>
      )}
      {isAnyUnmarked && <li>No color: nobody in the group gets credit for it.</li>}
    </ul>
  );
}

function MarkedFile({ file, writers, picked }: { file: ReportFileView; writers: Writers; picked: string | null }) {
  const { id, title, kind, words, text, slides, gaps } = file;
  const [isOpen, setIsOpen] = useState(false);
  const continuesHere = useRef<HTMLParagraphElement>(null);

  const parts = partsOf(text, picked, MOST_WORDS);
  const rest = parts.find(({ isLeftOut, isFolded }) => isFolded && !isLeftOut);
  const isComplete = isOpen || !rest;
  const isNothingLeft = parts.every(({ isLeftOut }) => isLeftOut);
  const Icon = kind === "presentation" ? GoogleSlidesIcon : GoogleDocsIcon;

  function showAll() {
    flushSync(() => setIsOpen(true));
    // The button is gone, so the keyboard goes on where the text stopped.
    continuesHere.current?.focus({ preventScroll: true });
  }

  return (
    <article aria-labelledby={`file-${id}`} className="scroll-mt-18 rounded-xl border border-border lg:scroll-mt-6">
      <header className="flex break-after-avoid items-center gap-3 px-5 py-4 sm:px-7">
        <Icon className="h-7" />
        <h3 id={`file-${id}`} className="min-w-0 font-bold break-words">
          {title}
        </h3>
        <p className="ml-auto shrink-0 text-sm text-muted">
          {picked !== null && `${wordsBy(picked, text).toLocaleString("en-US")} of `}
          {counted(words, "word")}
        </p>
      </header>

      {gaps.length > 0 && (
        <div className="bg-surface px-5 py-3 text-sm sm:px-7">
          <p className="font-bold">Not tracked</p>
          <ul>
            {gaps.map((gap) => (
              <li key={gap}>{gap}</li>
            ))}
          </ul>
          <p className="mt-1 text-muted">If more than one person wrote in it during that time, the new words are split evenly.</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 px-5 pt-4 pb-6 text-[1.0625rem] leading-[1.85] sm:px-7 print:block print:[&>*+*]:mt-3">
        {text.length === 0 && <p className="text-base text-muted">This file has no words.</p>}
        {picked !== null && isNothingLeft && text.length > 0 && (
          <p className="text-base text-muted print:hidden">Nothing by {writers[picked].name} in this file.</p>
        )}
        {parts.map((part, partIndex) => (
          <Fragment key={part.firstLine}>
            {part.isLeftOut && !isNothingLeft && (isComplete || !part.isFolded) && (
              <p className="text-sm text-muted print:hidden">{counted(part.lines.length, "paragraph")} by others</p>
            )}
            {part.lines.map((line, i) => {
              const slide = slideAbove(slides, parts, partIndex, i);
              const hidden = part.isLeftOut || (part.isFolded && !isComplete) ? "hidden print:block" : "";
              return (
                <Fragment key={i}>
                  {slide !== null && (
                    <h4 className={`mt-3 text-sm font-bold break-after-avoid first:mt-0 ${hidden}`}>Slide {slide}</h4>
                  )}
                  <p
                    ref={part === rest && i === 0 ? continuesHere : undefined}
                    tabIndex={part === rest && i === 0 ? -1 : undefined}
                    className={`break-words outline-none ${hidden}`}
                  >
                    <MarkedLine line={line} writers={writers} picked={picked} />
                  </p>
                </Fragment>
              );
            })}
          </Fragment>
        ))}
        {!isComplete && (
          <button type="button" onClick={showAll} className={`${smallButton} mt-2 justify-self-start print:hidden`}>
            Show the whole text
          </button>
        )}
      </div>
    </article>
  );
}
