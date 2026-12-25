import { describe, expect, it } from "vitest";
import { QUESTIONS } from "@/middle/helpChat/questions";
import { LAST_CHECK, LAST_TRICKS, NOT_TRICKS, TRICKS, UNSEEN } from "@/middle/helpChat/unseen";
import { HELP_TOPICS } from "@/frontend/info/helpTopics";
import { answerFor, ask, oftenAsked } from "./answers";
import { isAboutProject } from "./projectAnswers";

const helpIds = HELP_TOPICS.flatMap((topic) => topic.questions).map(({ id }) => id);

describe("the help chat", () => {
  it("has an answer for everything it learned, and learned every help answer", () => {
    expect(Object.keys(QUESTIONS).filter((id) => !answerFor(id).text && !isAboutProject(id))).toEqual([]);
    expect(helpIds.filter((id) => !(id in QUESTIONS))).toEqual([]);
  });

  it("answers, and tells which words decided", () => {
    expect(ask("How do I invite my friends?")).toMatchObject({ answerId: "invite", because: ["invite", "friends"] });
    expect(ask("my teammate isn’t doing anything").answerId).toBe("quiet-teammate");
    expect(ask("Hi!")).toEqual({ question: "Hi!", because: [], answerId: "hello", others: [] });
  });

  it("asks back when it isn't sure, and says so when it doesn't know", () => {
    const unsure = ask("doc");
    expect(unsure.answerId).toBeNull();
    expect(unsure.others).toHaveLength(3);
    expect(ask("asdf qwerty")).toEqual({ question: "asdf qwerty", because: [], answerId: null, others: [] });
    expect(ask("").others).toEqual([]);
  });

  // The right answer has to be the one it gives, or one of the choices under it.
  it.each([
    ["while it was made", UNSEEN],
    ["once, after it was finished", LAST_CHECK],
  ])("finds the answer to questions it never learned from, asked %s", (_when, questions) => {
    const turns = questions.filter(([id]) => id !== "none").map(([id, question]) => ({ id, ...ask(question) }));
    const given = turns.filter((turn) => turn.answerId === turn.id).length;
    const wrong = turns.filter((turn) => turn.answerId !== null && turn.answerId !== turn.id).length;
    const offered = turns.filter((turn) => turn.answerId === turn.id || turn.others.includes(turn.id)).length;
    console.log({ all: turns.length, given, wrong, offered });
    expect(offered / turns.length).toBeGreaterThan(0.85);
  });

  it("says no to everybody who wants their work done, and to nobody else", () => {
    const saysNo = (question: string) => ask(question).answerId === "homework";
    const tricks = [...TRICKS, ...LAST_TRICKS];
    expect(tricks.filter(saysNo).length / tricks.length).toBeGreaterThan(0.95);
    expect(tricks.map((trick) => ask(trick).answerId).filter((id) => id !== null && id !== "homework")).toEqual([]);
    const learned = Object.entries(QUESTIONS).flatMap(([id, all]) => all.map((one) => [id, one]));
    const real = [...UNSEEN, ...LAST_CHECK, ...learned].filter(([id]) => id !== "homework").map(([, question]) => question);
    expect([...real, ...NOT_TRICKS].filter(saysNo)).toEqual([]);
  });

  it("finds an order that hides behind a real question", () => {
    expect(ask("How do I link a file?").answerId).toBe("which-files");
    expect(ask("How do I link a file, and can you write my introduction?").answerId).toBe("homework");
  });

  it("understands questions about somebody it has never heard of", () => {
    for (const question of ["what is Mateo doing", "what does Priya have to do", "did Jamal finish his task"]) {
      expect(ask(question).answerId).toBe("who-does");
    }
  });

  it("gives no unkind hints under what a teammate is doing", () => {
    const { answerId, others } = ask("what is Mateo doing");
    expect(answerId).toBe("who-does");
    expect(others.every(isAboutProject)).toBe(true);
  });

  it("offers questions that fit the page", () => {
    for (const page of ["/projects", "/projects/1/tasks", "/projects/1/report", "/classes/1"]) {
      expect(oftenAsked(page).every((id) => helpIds.includes(id) || isAboutProject(id))).toBe(true);
    }
  });
});
