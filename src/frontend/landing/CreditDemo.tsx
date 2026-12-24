"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Avatar } from "@/frontend/shared/Avatar";
import { personClass } from "@/frontend/shared/people";
import { smallButton } from "@/frontend/shared/styles";
import { creditWords, editorShare, type Credit } from "./credit";
import { explainCredit } from "./explainCredit";
import { FIXED, MAYAS_SENTENCE, REWORDED, REWRITTEN } from "./mayasSentence";

const EXAMPLES = [
  { label: "Fix the typo", text: FIXED },
  { label: "Reword it", text: REWORDED },
  { label: "Rewrite it", text: REWRITTEN },
];

const MAYA = personClass(0);
const YOU = personClass(1);

// The marked copy and the text box lie on top of each other, so both need
// exactly the same size and spacing.
const LAYER = "col-start-1 row-start-1 min-w-0 border-2 px-(--pad) py-3 break-words whitespace-pre-wrap sm:py-5";

export function CreditDemo() {
  const [text, setText] = useState(MAYAS_SENTENCE);
  const credits = creditWords(MAYAS_SENTENCE, text);
  const { verdict, detail } = explainCredit(MAYAS_SENTENCE, text, credits);
  const yourPercent = Math.round(editorShare(credits));

  return (
    <div className="overflow-clip rounded-xl border border-border bg-background text-foreground">
      <div className="p-4 sm:p-8">
        <label htmlFor="mayas-sentence" className="flex items-center gap-3 font-semibold">
          <Avatar name="Maya" color={MAYA} size="sm" />
          Maya wrote this. Change anything you like.
        </label>

        <div className="mt-4 grid grid-cols-1 text-[1.375rem] leading-[1.65] [--pad:0.75rem] sm:text-[2.25rem] sm:leading-[1.5] sm:[--pad:1.5rem]">
          <div
            aria-hidden="true"
            className={`${LAYER} border-transparent text-transparent ${text === MAYAS_SENTENCE ? "credit-untouched" : ""}`}
          >
            {strokes(text, credits).map((stroke, index) => (
              <Stroke key={`${index}-${stroke.credit}`} credit={stroke.credit}>
                {stroke.text}
              </Stroke>
            ))}
            {"\n"}
          </div>
          {/* No spell check: some browsers send what you type to an online one.
              iPhones add 3px inside every text box, which has to come off again. */}
          <textarea
            id="mayas-sentence"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={400}
            spellCheck={false}
            autoComplete="off"
            className={`${LAYER} resize-none overflow-hidden rounded-lg border-input bg-transparent focus:border-foreground focus:outline-3 focus:outline-offset-0 focus:outline-brand supports-[-webkit-touch-callout:none]:px-[calc(var(--pad)-3px)]`}
          />
        </div>

        <div role="group" aria-label="Changes to try" className="mt-4 grid grid-cols-2 gap-2 sm:flex">
          {EXAMPLES.map(({ label, text: example }) => (
            <button key={label} type="button" onClick={() => setText(example)} className={smallButton}>
              {label}
            </button>
          ))}
          <button type="button" onClick={() => setText(MAYAS_SENTENCE)} className={`${smallButton} sm:ml-auto`}>
            Start over
          </button>
        </div>
      </div>

      <div className="bg-surface p-4 sm:p-8">
        <div className="flex justify-between text-lg font-bold">
          <span>Maya {100 - yourPercent}%</span>
          <span>You {yourPercent}%</span>
        </div>
        <div aria-hidden="true" className="mt-2 flex h-7 gap-0.5">
          <Share percent={100 - yourPercent} color={MAYA} />
          <Share percent={yourPercent} color={YOU} />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          {/* Screen readers get the same words from Announcement. */}
          <div aria-hidden="true">
            {/* The key makes it a new line, which moves in, only when the words change. */}
            <p key={verdict} className="credit-verdict display text-3xl sm:text-4xl">
              {verdict}
            </p>
            <p className="mt-2 min-h-[2lh] text-lg text-muted sm:min-h-0">{detail}</p>
          </div>
          <Announcement text={`${verdict} ${detail}`} />
          <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <Stroke credit="kept">Maya&rsquo;s word</Stroke>
            <Stroke credit="edited">Maya&rsquo;s, edited by you</Stroke>
            <Stroke credit="added">Your word</Stroke>
          </p>
        </div>
      </div>
    </div>
  );
}

// The colour says who gets the credit. The line under a word and the box around
// it say the same without colour.
function Stroke({ credit, children }: { credit: Credit | null; children: ReactNode }) {
  if (credit === "added") {
    return (
      <span
        className={`marked-behind sweep outline-2 outline-(--person) ${YOU}`}
        style={{ animationDuration: "0.45s", animationTimingFunction: "var(--glide)" }}
      >
        {children}
      </span>
    );
  }
  if (credit === "edited") {
    return (
      <span className={`marked-behind ${MAYA}`}>
        <span className={`underline decoration-(--person) decoration-[0.14em] underline-offset-[0.14em] [text-decoration-skip-ink:none] ${YOU}`}>{children}</span>
      </span>
    );
  }
  return credit ? <span className={`marked-behind ${MAYA}`}>{children}</span> : children;
}

// Moves as long as the pen that marks the new words.
function Share({ percent, color }: { percent: number; color: string }) {
  return (
    <span
      style={{ flexGrow: percent }}
      className={`basis-0 rounded bg-(--person) motion-safe:transition-[flex-grow] motion-safe:duration-450 motion-safe:ease-(--glide) ${color}`}
    />
  );
}

// Screen readers hear the result once the typing stops, not after every letter.
function Announcement({ text }: { text: string }) {
  const [announced, setAnnounced] = useState(text);

  useEffect(() => {
    const timer = setTimeout(() => setAnnounced(text), 1000);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <p role="status" className="sr-only">
      {announced}
    </p>
  );
}

// Neighbouring words with the same credit share one stroke of the highlighter.
function strokes(text: string, credits: Credit[]): { text: string; credit: Credit | null }[] {
  const result: { text: string; credit: Credit | null }[] = [];
  let next = 0;

  // Splitting this way gives a word, a gap, a word, a gap, and so on.
  text.split(/(\s+)/).forEach((piece, index) => {
    if (piece === "") return;
    const isGap = index % 2 === 1;
    const credit = isGap ? (credits[next - 1] === credits[next] ? credits[next] : null) : credits[next++];

    const last = result.at(-1);
    if (last && last.credit === credit) last.text += piece;
    else result.push({ text: piece, credit });
  });

  return result;
}
