"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { CloseIcon } from "@/frontend/shared/icons";
import { LogoMark } from "@/frontend/shared/Logo";
import { primaryButton, textInput, textLink } from "@/frontend/shared/styles";
import { answerFor, ask, oftenAsked, type Turn } from "./answers";
import { ProjectReply } from "./ProjectReply";
import { isAboutProject } from "./projectAnswers";

export type AskPanelProps = { pathname: string; turns: Turn[]; onTurn: (turn: Turn) => void; onClose: () => void };

export function AskPanel({ pathname, turns, onTurn, onClose }: AskPanelProps) {
  const input = useRef<HTMLInputElement>(null);
  const newest = useRef<HTMLLIElement>(null);

  // Not on a phone, where the keyboard would cover half of the chat.
  useEffect(() => {
    if (matchMedia("(hover: hover)").matches) input.current?.focus();
  }, []);
  useEffect(() => {
    newest.current?.scrollIntoView({ block: "start" });
  }, [turns.length]);

  const projectId = pathname.match(/^\/projects\/([\w-]{36})/)?.[1] ?? null;
  const add = (turn: Turn) => onTurn({ ...turn, projectId });
  const choose = (id: string) => add({ question: answerFor(id).title, because: [], answerId: id, others: [] });

  return (
    <section
      role="dialog"
      aria-labelledby="ask-title"
      onKeyDown={(event) => event.key === "Escape" && onClose()}
      className="ask-panel fixed inset-x-0 bottom-0 z-30 flex h-[min(38rem,85dvh)] flex-col overflow-hidden rounded-t-2xl border border-border bg-background shadow-2xl sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-100 sm:rounded-2xl print:hidden"
    >
      <div className="flex items-center justify-between bg-band pr-2 pl-4 text-band-foreground">
        <h2 id="ask-title" className="display text-xl">
          Ask GroupSplit
        </h2>
        <button type="button" aria-label="Close" onClick={onClose} className="flex h-14 w-11 cursor-pointer items-center justify-center rounded-lg">
          <CloseIcon />
        </button>
      </div>

      {/* A link in an answer opens its page, so the chat makes room for it. */}
      <div role="log" className="relative flex-1 overflow-y-auto overscroll-contain p-4" onClick={(event) => (event.target as Element).closest("a") && onClose()}>
        <p>
          I&rsquo;m GroupSplit&rsquo;s own small AI. I know how the site works{projectId && ", and what’s on this project’s board"}.
        </p>
        <p className="mt-2 text-sm text-muted">
          I can&rsquo;t write or do schoolwork. What you type here stays on your device.
        </p>
        {turns.length === 0 && <Choices ids={oftenAsked(pathname)} onChoose={choose} />}

        <ol className="mt-6 grid gap-6">
          {turns.map((turn, index) => (
            <li key={index} ref={index === turns.length - 1 ? newest : null} className="scroll-mt-4">
              <p className="asked ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-foreground px-4 py-2 break-words text-background">
                <span className="sr-only">You: </span>
                <Marked text={turn.question} words={turn.because} />
              </p>
              <div className="answered mt-3 flex gap-3">
                <LogoMark className="mt-0.5 h-6 w-6 shrink-0" />
                <div className="min-w-0 flex-1">
                  <Reply turn={turn} />
                  {turn.others.length > 0 && <Choices ids={turn.others} onChoose={choose} />}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <form
        className="flex gap-2 border-t border-border p-3"
        onSubmit={(event) => {
          event.preventDefault();
          const question = input.current?.value.trim();
          if (!input.current || !question) return;
          add(ask(question));
          input.current.value = "";
        }}
      >
        <label htmlFor="ask-question" className="sr-only">
          Your question
        </label>
        <input ref={input} id="ask-question" type="text" maxLength={300} autoComplete="off" placeholder="Type your question" className={textInput} />
        <button type="submit" className={primaryButton}>
          Ask
        </button>
      </form>
    </section>
  );
}

function Reply({ turn: { question, answerId, others, projectId } }: { turn: Turn }) {
  if (answerId && isAboutProject(answerId)) return <ProjectReply id={answerId} question={question} projectId={projectId} />;
  if (answerId) {
    const { title, text } = answerFor(answerId);
    return (
      <>
        {title && <h3 className="font-bold">{title}</h3>}
        <div className={`grid grid-cols-1 gap-3 ${title ? "mt-1" : ""}`}>{text}</div>
        {others.length > 0 && <p className="mt-4 text-sm text-muted">Or did you mean:</p>}
      </>
    );
  }
  if (others.length > 0) return <p>I&rsquo;m not sure what you mean. I only know how GroupSplit works. Is it one of these?</p>;
  return (
    <p>
      I don&rsquo;t know that one. I only know how GroupSplit works. Try other words, or{" "}
      <Link href="/feedback" className={textLink}>
        send us a message
      </Link>
      .
    </p>
  );
}

function Choices({ ids, onChoose }: { ids: string[]; onChoose: (id: string) => void }) {
  return (
    <ul className="mt-3 grid justify-items-start gap-2">
      {ids.map((id) => (
        <li key={id}>
          <button
            type="button"
            onClick={() => onChoose(id)}
            className="min-h-11 cursor-pointer rounded-2xl border-2 border-input px-4 py-2 text-left text-sm font-semibold hover:border-foreground"
          >
            {answerFor(id).title}
          </button>
        </li>
      ))}
    </ul>
  );
}

// Marks the words that made the AI choose its answer.
function Marked({ text, words }: { text: string; words: string[] }) {
  return text.split(/([\p{L}\d'’-]+)/u).map((part, index) =>
    words.includes(part.toLowerCase().replace(/['’-]/g, "")) ? (
      <mark key={index} className="reason-word rounded-sm bg-brand px-0.5 text-ink">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}
