"use client";

import Link from "next/link";
import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import { fieldLabel, textInput, textLink } from "@/frontend/shared/styles";
import { readingPage, readingPageSide } from "./layout";
import { matchesSearch } from "./search";

// The questions are part of the page itself, so they are all there even without
// scripts. Typing only hides the ones that don't match.
export function HelpFilter({ nav, children }: { nav: ReactNode; children: ReactNode }) {
  const input = useRef<HTMLInputElement>(null);
  const topics = useRef<HTMLDivElement>(null);
  const [result, setResult] = useState<{ search: string; found: number } | null>(null);

  function filter(search: string) {
    let found = 0;
    for (const topic of topics.current!.querySelectorAll<HTMLElement>("section")) {
      const questions = [...topic.querySelectorAll<HTMLElement>("[data-question]")];
      for (const question of questions) {
        question.hidden = !matchesSearch(`${question.textContent} ${question.dataset.question}`, search);
      }
      const shown = questions.filter((question) => !question.hidden).length;
      topic.hidden = shown === 0;
      found += shown;
    }
    setResult(search.trim() ? { search: search.trim(), found } : null);
  }

  // The question a link points to may be hidden, so show everything again
  // before the browser jumps there.
  function onClick(event: MouseEvent) {
    if (!result || !(event.target as Element).closest('a[href*="#"]')) return;
    input.current!.value = "";
    filter("");
  }

  return (
    <div onClick={onClick} className={readingPage}>
      <div className={readingPageSide}>
        <form role="search" onSubmit={(event) => event.preventDefault()} className="mb-4 noscript:hidden">
          <label htmlFor="help-search" className={fieldLabel}>
            Find a question
          </label>
          <input
            ref={input}
            id="help-search"
            type="search"
            autoComplete="off"
            onChange={(event) => filter(event.target.value)}
            className={`mt-2 ${textInput}`}
          />
          <p role="status" className="text-sm text-muted not-empty:mt-2">
            {result && (result.found === 1 ? "1 question matches" : `${result.found} questions match`)}
          </p>
        </form>
        <div hidden={result !== null}>{nav}</div>
      </div>

      <div ref={topics}>
        {result?.found === 0 && (
          <p className="mb-14 text-lg">
            Nothing here matches &ldquo;{result.search}&rdquo;. Try one word, like &ldquo;school&rdquo; or
            &ldquo;points&rdquo;, or{" "}
            <Link href="/feedback" className={textLink}>
              ask us
            </Link>
            .
          </p>
        )}
        {children}
      </div>
    </div>
  );
}
