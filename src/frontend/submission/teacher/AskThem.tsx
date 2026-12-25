"use client";

import { useState } from "react";
import type { ReportFileView, ReportPerson } from "@/middle/report/types";
import { questionsFor, type TeacherQuestion } from "@/middle/submission/questions";
import { Avatar } from "@/frontend/shared/Avatar";
import { personClass } from "@/frontend/shared/people";
import { secondaryButton, sectionHeading, smallButton } from "@/frontend/shared/styles";

// Questions the teacher can ask each student about their own part. They are made here in
// the browser, and only when the teacher wants them.
export function AskThem({ people, files }: { people: ReportPerson[]; files: ReportFileView[] }) {
  // Which question of each person is shown. Null while they are hidden.
  const [round, setRound] = useState<number | null>(null);

  return (
    <section aria-labelledby="ask-them-heading" className={round === null ? "print:hidden" : ""}>
      <h2 id="ask-them-heading" className={sectionHeading}>
        Does everyone understand their part?
      </h2>
      <p className="mt-2 max-w-2xl">
        If you want, GroupSplit&rsquo;s own AI picks a sentence that each person wrote, and suggests a question about it. It
        changes no number, and the group doesn&rsquo;t see it.
      </p>

      {round === null ? (
        <button type="button" onClick={() => setRound(0)} className={`${secondaryButton} mt-4`}>
          Suggest questions
        </button>
      ) : (
        <>
          <ul ref={focus} tabIndex={-1} className="mt-6 grid gap-8 outline-none md:grid-cols-2 md:gap-x-12">
            {questionsFor({ people, files }).map(({ id, name, index, questions }) => (
              <li key={id} className="flex gap-3">
                <Avatar name={name} color={personClass(index)} />
                <Question name={name} question={questions[round % questions.length]} />
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-3 print:hidden">
            <button type="button" onClick={() => setRound(round + 1)} className={smallButton}>
              Other questions
            </button>
            <button type="button" onClick={() => setRound(null)} className={smallButton}>
              Hide them
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function Question({ name, question }: { name: string; question: TeacherQuestion | undefined }) {
  return (
    <div className="min-w-0 flex-1">
      <h3 className="font-bold break-words">{name}</h3>
      {question ? (
        <>
          <blockquote className="mt-1 break-words">&ldquo;{question.sentence}&rdquo;</blockquote>
          <p className="mt-1 text-sm break-words text-muted">In {question.fileTitle}</p>
          <p className="mt-2 font-semibold">{question.ask}</p>
        </>
      ) : (
        <p className="mt-1 text-muted">Wrote too little to pick a sentence. You could ask what they worked on.</p>
      )}
    </div>
  );
}

// The button that was pressed is gone then, so the keyboard goes on from the list.
const focus = (list: HTMLElement | null) => list?.focus();
