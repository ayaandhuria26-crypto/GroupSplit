"use client";

import { useState } from "react";
import { GoogleDocsIcon } from "@/frontend/shared/brandIcons";
import { personClass } from "@/frontend/shared/people";
import { SAMPLE_PARAGRAPHS, SAMPLE_WRITERS, wordShares, type SampleWriter } from "./sampleEssay";

const SHARES = wordShares(SAMPLE_PARAGRAPHS.flat());
const colorOf = (writer: SampleWriter) => personClass(SAMPLE_WRITERS.indexOf(writer));

// An essay with every sentence marked by its writer. Picking a name leaves only
// that person's sentences marked.
export function SampleReport() {
  const [only, setOnly] = useState<SampleWriter | null>(null);
  let sentenceNumber = 0;

  return (
    <figure className="overflow-hidden rounded-xl border border-border bg-background text-foreground shadow-[0_30px_60px_-20px_rgb(0_0_0/0.35)]">
      <figcaption>
        <div className="flex items-center gap-3 px-5 py-3 sm:px-7">
          <GoogleDocsIcon className="h-6" />
          <span className="font-semibold">History essay</span>
          <span className="ml-auto text-sm text-muted">Example</span>
        </div>
        <div className="flex gap-0.5">
          {SHARES.map(({ name, percent }) => (
            <button
              key={name}
              type="button"
              aria-pressed={only === name}
              aria-label={`${name} ${percent}%, show only these sentences`}
              onClick={() => setOnly(only === name ? null : name)}
              style={{ flexGrow: percent }}
              className={`min-h-13 min-w-0 basis-0 cursor-pointer px-3 py-1.5 text-left leading-tight font-bold -outline-offset-4 sm:px-4 ${colorOf(name)} ${
                only && only !== name ? "bg-(--person)/25" : "bg-(--person) text-ink"
              }`}
            >
              {name} <span className="block text-sm font-semibold sm:inline sm:text-base">{percent}%</span>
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
                const delay = `${sentenceNumber++ * 0.22}s`;
                const plain = only !== null && only !== by;
                return (
                  <span key={text}>
                    <span className="sr-only">{by}: </span>
                    <span
                      style={plain ? { background: "none" } : { animationDelay: delay }}
                      className={`marked sweep ${colorOf(by)} ${plain ? "text-muted" : ""}`}
                    >
                      {text}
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
