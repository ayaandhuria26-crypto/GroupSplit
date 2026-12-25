import { describe, expect, it } from "vitest";
import type { ReportFileView, ReportPerson, TextPiece } from "@/middle/report/types";
import { questionsFor } from "./questions";

const person = (id: string, index: number) => ({ id, name: `${id} Example`, index }) as ReportPerson;
const file = (text: TextPiece[][]) => ({ id: "f", title: "Our report", text }) as ReportFileView;
const by = (writer: string | string[], text: string): TextPiece => ({ by: [writer].flat(), edited: [], text });

const people = [person("maya", 0), person("leo", 1), person("sam", 2)];

describe("questions for the teacher", () => {
  it("picks sentences each person wrote, and asks what fits", () => {
    const [maya, leo, sam] = questionsFor({
      people,
      files: [
        file([
          [by("maya", "Dust storms buried whole farms because nothing held the dry soil down. Short one.")],
          [by("leo", "About 2.5 million people had left the Plains by the year 1940."), by("leo", "They moved west and looked for work on other farms there.")],
        ]),
      ],
    });
    expect(maya.questions).toEqual([
      {
        sentence: "Dust storms buried whole farms because nothing held the dry soil down.",
        fileTitle: "Our report",
        ask: "Why is that? Explain it without looking at the text.",
      },
    ]);
    expect(leo.questions.map(({ ask }) => ask).sort()).toEqual([
      "What does this mean, in your own words?",
      "Where did you find this, and how do you know it’s right?",
    ]);
    expect(sam.questions).toEqual([]);
  });

  it("leaves out headings, sources and rows of numbers", () => {
    const [maya] = questionsFor({
      people,
      files: [
        file([
          [by("maya", "Environmental Protection Agency: Learn About Heat Islands and Their Effects")],
          [by("maya", "Day 2: Market Street 94, Linden Street 78, Oak Street 81")],
        ]),
      ],
    });
    expect(maya.questions).toEqual([]);
  });

  it("doesn't cut a sentence off after Dr. or U.S.", () => {
    const sentence = "The people of Montgomery followed Dr. King, one of the best speakers in U.S. history, e.g. in Washington.";
    const [maya] = questionsFor({ people, files: [file([[by("maya", `${sentence} That was all.`)]])] });
    expect(maya.questions.map(({ sentence }) => sentence)).toEqual([sentence]);
  });

  it("leaves out sentences that two people wrote, and links", () => {
    const [maya, leo] = questionsFor({
      people,
      files: [
        file([
          [by("maya", "The first half of this long sentence is mine"), by("leo", "and the second half of it is by somebody else.")],
          [by(["maya", "leo"], "We typed this sentence at the very same moment in class.")],
          [by("maya", "We found this on https://example.com/a on the third of January in the library.")],
          [by("maya", "A teammate only fixed"), by("leo", "one"), by("maya", "single word in this quite long sentence of mine.")],
        ]),
      ],
    });
    expect(maya.questions.map(({ sentence }) => sentence)).toEqual([
      "A teammate only fixed one single word in this quite long sentence of mine.",
    ]);
    expect(leo.questions).toEqual([]);
  });

  it("takes the sentences that say the most about somebody's part first", () => {
    const [maya] = questionsFor({
      people,
      files: [
        file([
          [by("maya", "This is a sentence that everybody could have written here. Trees cool a street, and the leaves of trees give shade to a street.")],
          [by("maya", "Trees also cool the street when their leaves let out water.")],
          [by("leo", "This is a sentence that everybody could have written here too.")],
        ]),
      ],
    });
    expect(maya.questions[0].sentence).toMatch(/^Trees/);
    expect(maya.questions.at(-1)?.sentence).toMatch(/^This is a sentence/);
  });
});
