import { learnQuestions } from "@/middle/helpChat/find";
import type { ReportView, TextPiece } from "@/middle/report/types";

// Questions a teacher can ask each student, to hear if they understand their own part.
// They change no number, and only the teacher gets them.
//
// The AI that finds help answers picks the sentences too. It compares what each person
// wrote, takes the sentences that fit that person best, and keeps nothing.

export type TeacherQuestion = { sentence: string; fileTitle: string; ask: string };
export type PersonQuestions = { id: string; name: string; index: number; questions: TeacherQuestion[] };

const MOST_QUESTIONS = 4;
const FEWEST_WORDS = 8;
const MOST_WORDS = 40;
// A typo that a teammate fixed doesn't make it somebody else's sentence.
const NEARLY_ALL = 0.9;
// A sentence ends with a . ! or ? but not after "Dr.", "e.g." or the letters in "U.S."
const SENTENCE_END = /(?<=[.!?][”"]?)(?<!\b(?:Dr|Mr|Mrs|Ms|Prof|St|Jr|vs|etc|\p{L})\.)\s+/u;

export function questionsFor({ people, files }: Pick<ReportView, "people" | "files">): PersonQuestions[] {
  const sentences = files.flatMap(({ title, text }) =>
    text.flatMap(sentencesIn).map((sentence) => ({ ...sentence, fileTitle: title })),
  );
  const writtenBy = (id: string) => sentences.filter(({ writer }) => writer === id);
  const find = learnQuestions(Object.fromEntries(people.map(({ id }) => [id, writtenBy(id).map(({ text }) => text)])));

  return people.map(({ id, name, index }) => {
    const fit = (text: string) => find(text).matches.find((match) => match.id === id)?.score ?? 0;
    const best = writtenBy(id)
      .map((sentence) => ({ ...sentence, fit: fit(sentence.text) }))
      .sort((a, b) => b.fit - a.fit)
      .slice(0, MOST_QUESTIONS);
    return {
      id,
      name,
      index,
      questions: best.map(({ text, fileTitle }) => ({ sentence: text, fileTitle, ask: askAbout(text) })),
    };
  });
}

function askAbout(sentence: string): string {
  if (/\d/.test(sentence)) return "Where did you find this, and how do you know it’s right?";
  if (/\b(?:because|so|therefore|why)\b/i.test(sentence)) return "Why is that? Explain it without looking at the text.";
  return "What does this mean, in your own words?";
}

// The sentences in a line that are long enough to ask about and have one clear writer.
// Headings, lists of sources and rows of numbers don't end like a sentence.
function sentencesIn(line: TextPiece[]): { text: string; writer: string }[] {
  // The pieces are whole words, with one space between them.
  const text = line.map((piece) => piece.text).join(" ");
  // Who wrote each letter, and the space after it. Null when two people share it.
  const writers = line.flatMap(({ by, text }) => Array.from({ length: text.length + 1 }, () => (by.length === 1 ? by[0] : null)));

  let end = 0;
  return text.split(SENTENCE_END).flatMap((part) => {
    const start = text.indexOf(part, end);
    end = start + part.length;
    const letters = writers.slice(start, end);
    const writer = letters[Math.floor(letters.length / 2)];
    const words = part.trim().split(/\s+/).length;

    const isTheirs = writer && letters.filter((one) => one === writer).length >= letters.length * NEARLY_ALL;
    const isSentence = /[.!?][”"]?\s*$/.test(part) && !/https?:|www\./.test(part);
    const fits = isSentence && words >= FEWEST_WORDS && words <= MOST_WORDS;
    return isTheirs && fits ? [{ text: part.trim(), writer }] : [];
  });
}
