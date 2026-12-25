"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { projectFactsAction } from "@/middle/helpChat/actions";
import type { ProjectFacts } from "@/middle/helpChat/facts";
import { schoolDay } from "@/middle/projects/schoolDay";
import { dueCountdown } from "@/frontend/shared/dueCountdown";
import { textLink } from "@/frontend/shared/styles";
import { answerFromProject, type ProjectQuestion } from "./projectAnswers";

// An answer from the project that is open. It looks at the board again each time,
// because somebody may have finished a task since the last question.
export function ProjectReply({ id, question, projectId }: { id: ProjectQuestion; question: string; projectId?: string | null }) {
  const [facts, setFacts] = useState<ProjectFacts | "loading" | null>("loading");

  useEffect(() => {
    if (!projectId) return;
    let isGone = false;
    projectFactsAction(projectId)
      .catch(() => null)
      .then((loaded) => {
        if (!isGone) setFacts(loaded);
      });
    return () => {
      isGone = true;
    };
  }, [projectId]);

  if (!projectId) return <p>Open the project you mean, and ask me again there. I only look at the one that&rsquo;s open.</p>;
  if (facts === "loading") return <p className="text-muted">Looking at your board…</p>;
  if (!facts) return <p>I can&rsquo;t reach your board right now. Try again in a moment.</p>;

  const { text, tasks, page } = answerFromProject(id, facts, question);
  return (
    <>
      <p>{text}</p>
      {tasks.length > 0 && (
        <ul className="mt-3 divide-y divide-border border-y border-border">
          {tasks.map(({ title, owner, isMine, dueDate, status }, index) => (
            <li key={index} className="py-2">
              <p className="font-semibold break-words">{title}</p>
              <p className="text-sm text-muted">
                {[isMine ? "You" : owner, status === "done" ? "Done" : !owner && "Nobody yet", status !== "done" && dueDate && due(dueDate)]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      )}
      <Link href={`/projects/${projectId}/${page}`} className={`${textLink} mt-3 inline-block`}>
        {page === "report" ? "Open the report" : "Open the board"}
      </Link>
    </>
  );
}

const due = (dueDate: string) => dueCountdown(dueDate, schoolDay(new Date())).text;
