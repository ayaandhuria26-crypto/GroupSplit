import Link from "next/link";
import type { ReactNode } from "react";
import { learnQuestions, type Match } from "@/middle/helpChat/find";
import { QUESTIONS } from "@/middle/helpChat/questions";
import { soundsLikeSchoolwork } from "@/middle/helpChat/schoolwork";
import { HELP_TOPICS } from "@/frontend/info/helpTopics";
import { textLink } from "@/frontend/shared/styles";
import { isAboutProject, PROJECT_QUESTIONS } from "./projectAnswers";

// What the help chat says, and when it is sure enough to say it.

export type Answer = { title: string; text: ReactNode };
// Without an answer, "others" are what the question might mean.
// The project is the one that was open when somebody asked.
export type Turn = {
  question: string;
  because: string[];
  answerId: string | null;
  others: string[];
  projectId?: string | null;
};

// Answers that aren't on the help page, because nobody looks for them there.
const feedback = (
  <Link href="/feedback" className={textLink}>
    Feedback
  </Link>
);
const SMALL_TALK: Record<string, ReactNode> = {
  hello: "Hi! What do you want to know about GroupSplit?",
  thanks: "You’re welcome! Ask me anything else about GroupSplit.",
  "who-are-you": (
    <p>
      I&rsquo;m GroupSplit&rsquo;s own small AI, not a person. I look for the answer on our help pages that fits your question,
      so I only know how the site works. To reach a real person, go to {feedback}.
    </p>
  ),
  broken: (
    <p>
      Sorry about that. Load the page again first. If that doesn&rsquo;t help, tell us what happened under {feedback}, and
      we&rsquo;ll look at it.
    </p>
  ),
  homework: (
    <p>
      I can&rsquo;t write or do schoolwork. That part is yours, and I only know how GroupSplit works. Stuck?{" "}
      <Link href="/help#stuck" className={textLink}>
        Tell your group
      </Link>
      , or ask your teacher.
    </p>
  ),
};

const HELP = new Map(HELP_TOPICS.flatMap((topic) => topic.questions).map((question) => [question.id, question]));

// It also learns from the titles and the search words of the help page.
const find = learnQuestions(
  Object.fromEntries(
    Object.entries(QUESTIONS)
      .filter(([id]) => id !== "homework")
      .map(([id, asked]) => {
        const help = HELP.get(id);
        return [id, help ? [...asked, help.title, help.words] : asked];
      }),
  ),
);

export function answerFor(id: string): Answer {
  if (isAboutProject(id)) return { title: PROJECT_QUESTIONS[id], text: "" };
  const help = HELP.get(id);
  return help ? { title: help.title, text: help.answer } : { title: "", text: SMALL_TALK[id] };
}

export function ask(question: string): Turn {
  const { matches, because } = find(question);
  const [best, second] = matches;
  // Sure means a good match that is clearly better than the next one.
  const isSure = best !== undefined && best.score >= 0.15 && best.score - (second?.score ?? 0) >= 0.03;

  // The better an answer fits, the more a question has to sound like schoolwork to get a no.
  const isSchoolwork = soundsLikeSchoolwork(question) > (isSure ? best.score * 10 : 1);
  if (isSchoolwork) return { question, because: [], answerId: "homework", others: [] };
  if (!best) return { question, because: [], answerId: null, others: [] };
  const isTalk = best.id in SMALL_TALK;
  if (isSure && isTalk) return { question, because: [], answerId: best.id, others: [] };

  const pages = matches.filter(({ id }) => HELP.has(id) || isAboutProject(id));
  if (!isSure) return { question, because, answerId: null, others: idsOf(pages.slice(0, 3)) };
  // "Someone isn't doing anything" would be an unkind hint under what a teammate has done.
  const fits = (id: string) => id !== best.id && (isAboutProject(id) || !isAboutProject(best.id));
  const close = pages.filter(({ id, score }) => fits(id) && score > best.score / 2);
  return { question, because, answerId: best.id, others: idsOf(close.slice(0, 2)) };
}

const idsOf = (matches: Match[]) => matches.map(({ id }) => id);

// What people often want to know on the page they are on.
const OFTEN: [RegExp, string[]][] = [
  [/\/tasks/, ["my-tasks", "who-does", "auto-split"]],
  [/\/files/, ["link-first", "not-tracked", "change-file"]],
  [/\/report/, ["my-share", "report-wrong", "fair-share"]],
  [/\/submit/, ["turn-in", "teacher-sees", "without-teacher"]],
  [/^\/projects\/[\w-]{36}/, ["my-tasks", "due-dates", "progress"]],
  [/^\/classes/, ["teachers", "class-code", "teacher-sees"]],
  [/^\/connectors/, ["change-file", "reconnect", "need-drive"]],
];

export function oftenAsked(pathname: string): string[] {
  return OFTEN.find(([page]) => page.test(pathname))?.[1] ?? ["start", "my-share", "link-first"];
}
