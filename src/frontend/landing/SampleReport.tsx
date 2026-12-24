"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { GoogleDocsIcon } from "@/frontend/shared/brandIcons";
import { personClass } from "@/frontend/shared/people";
import { barPieces, SAMPLE_PARAGRAPHS, SAMPLE_WRITERS, wordShares, type SampleWriter } from "./sampleEssay";

const SENTENCES = SAMPLE_PARAGRAPHS.flat();
const SHARES = wordShares(SENTENCES);
const PIECES = barPieces(SENTENCES);
const WORDS = SHARES.reduce((sum, { words }) => sum + words, 0);

const colorOf = (writer: SampleWriter) => personClass(SAMPLE_WRITERS.indexOf(writer));

// Tells the CSS when a sentence is marked: after how many words, how long it
// is, and how many times the pen changed hands before it.
const turnOf = (sentence: number) =>
  ({
    "--words-before": PIECES[sentence].before.inText,
    "--words": PIECES[sentence].words,
    "--pens-before": sentence,
  }) as CSSProperties;

// An essay with every sentence marked by its writer. Picking a name leaves only
// that person's sentences marked.
export function SampleReport() {
  const [only, setOnly] = useState<SampleWriter | null>(null);
  // While the page opens, a pen goes through the essay and the bar fills up with
  // it. Picking a name ends that at once.
  const [isOpening, setIsOpening] = useState(true);
  let sentence = 0;

  function pick(name: SampleWriter) {
    setIsOpening(false);
    setOnly(only === name ? null : name);
  }

  return (
    <figure
      style={{ "--all-words": WORDS, "--all-pens": SENTENCES.length } as CSSProperties}
      className={`essay overflow-hidden rounded-xl border border-border bg-background text-foreground shadow-[0_30px_60px_-20px_rgb(0_0_0/0.35)] ${isOpening ? "essay-opening" : ""}`}
    >
      <figcaption>
        <div className="flex items-center gap-3 px-5 py-3 sm:px-7">
          <GoogleDocsIcon className="h-6" />
          <span className="font-semibold">History essay</span>
          <span className="ml-auto text-sm text-muted">Example</span>
        </div>
        <div className="relative flex gap-0.5">
          {isOpening && <Pieces />}
          {SHARES.map(({ name, words, percent }) => (
            <button
              key={name}
              type="button"
              aria-pressed={only === name}
              aria-label={`${name} ${percent}%, show only these sentences`}
              onClick={() => pick(name)}
              style={{ flexGrow: words }}
              className={`essay-share relative min-h-13 min-w-0 basis-0 cursor-pointer text-left leading-tight font-bold -outline-offset-4 ${colorOf(name)} ${
                only && only !== name ? "bg-(--person)/25" : "bg-(--person) text-ink"
              }`}
            >
              <ShareLabel name={name}>{percent}%</ShareLabel>
            </button>
          ))}
        </div>
      </figcaption>

      <div className="px-5 pt-5 pb-7 sm:px-7 sm:pt-6">
        <p className="display text-2xl">The Dust Bowl</p>
        <div className="mt-3 grid gap-3 text-[1.0625rem] leading-[1.85]">
          {SAMPLE_PARAGRAPHS.map((sentences) => (
            <p key={sentences[0].text}>
              {sentences.map(({ by, text }) => {
                const isPlain = only !== null && only !== by;
                return (
                  <span key={text}>
                    <span className="sr-only">{by}: </span>
                    <span
                      style={turnOf(sentence++)}
                      data-plain={isPlain || undefined}
                      className={`essay-sentence marked ${colorOf(by)} ${isPlain ? "text-muted" : ""}`}
                    >
                      <span className="pen">{text}</span>
                    </span>{" "}
                  </span>
                );
              })}
            </p>
          ))}
        </div>
        <p className="mt-5 text-sm text-muted">Pick a name to see only that person&rsquo;s sentences.</p>
      </div>
    </figure>
  );
}

// Only for the opening: the sentences as pieces of the bar, in the order of the
// text. When all are there they are sorted by writer, and lie exactly where the
// three shares are.
function Pieces() {
  return (
    <div aria-hidden="true" className="essay-pieces absolute inset-0 bg-surface leading-tight font-bold text-ink">
      {PIECES.map(({ by, words, before }, index) => (
        <span
          key={index}
          data-joins={PIECES.slice(0, index).some((piece) => piece.by === by) || undefined}
          style={
            {
              ...turnOf(index),
              left: `${(before.inText / WORDS) * 100}%`,
              width: `${(words / WORDS) * 100}%`,
              // The way to its own writer's pieces, in widths of this piece.
              "--way": `${((before.sorted - before.inText) / words) * 100}%`,
            } as CSSProperties
          }
          className={`essay-piece absolute inset-y-0 flex items-center border-r-2 border-background bg-(--person) ${colorOf(by)}`}
        >
          <ShareLabel name={by} />
        </span>
      ))}
    </div>
  );
}

// The space of the percent is kept free where there is none yet, so the name
// doesn't move when it gets one.
function ShareLabel({ name, children }: { name: SampleWriter; children?: ReactNode }) {
  return (
    <span className="block px-3 py-1.5 whitespace-nowrap sm:px-4">
      {name} <span className="block text-sm font-semibold sm:inline sm:text-base">{children ?? <>&nbsp;</>}</span>
    </span>
  );
}
