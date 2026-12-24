import { listOf } from "@/middle/tasks/names";
import type { PersonDetails, ReportView } from "@/middle/report/types";

// What the report says around its numbers. Only facts: a share is below, inside
// or above the fair range, and what that means is up to the people reading.

export type Reader = "student" | "teacher" | "link";

// Only the teacher gets details about people who aren't the reader.
export function readerOf({ people, details }: Pick<ReportView, "people" | "details">): Reader {
  if (people.some(({ isViewer }) => isViewer)) return "student";
  return details.length > 0 ? "teacher" : "link";
}

export function hasShares({ people }: Pick<ReportView, "people">): boolean {
  return people.some(({ share }) => share !== null);
}

const wholeNumber = new Intl.NumberFormat("en-US");

// "1 word", "1,204 words"
export function counted(amount: number, one: string, more = `${one}s`): string {
  return `${wholeNumber.format(amount)} ${amount === 1 ? one : more}`;
}

const oneDecimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const momentFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/New_York",
});

// The line under the title: what the shares were worked out from, and when.
export function sourceText(view: ReportView, isOpen: boolean): string {
  if (!hasShares(view)) {
    return isOpen
      ? "There is nothing to go on yet. The report starts when someone writes in a linked file or finishes a task that everyone agreed to."
      : "There was nothing to go on: no words in a linked file, and no finished task that everyone agreed to.";
  }

  const files = view.files.filter(({ words }) => words > 0).length;
  const tasks = view.people.reduce((sum, { tasks: { done, notAgreed } }) => sum + done - notAgreed, 0);
  const sources = [
    ...(files > 0 ? [counted(files, "linked file")] : []),
    ...(tasks > 0 ? [counted(tasks, "finished task")] : []),
    ...(view.ratings.counted ? ["the group’s ratings"] : []),
  ];
  const from = sources.length > 0 ? ` from ${listOf(sources)}` : "";
  return `Worked out${from} on ${momentFormat.format(new Date(view.madeAt))}.`;
}

export function rangeText([low, high]: ReportView["fairRange"]): string {
  return `${oneDecimal.format(low)}% to ${oneDecimal.format(high)}%`;
}

export function evenShareText({ fairShare }: Pick<ReportView, "fairShare">): string {
  return `${oneDecimal.format(fairShare)}%`;
}

// Null for somebody on their own, who has nobody to compare with.
export function fairShareText({ people, fairShare, fairRange }: ReportView): string | null {
  if (people.length < 2) return null;
  return `With ${people.length} people, an even share is ${evenShareText({ fairShare })}. Anything from ${rangeText(fairRange)} counts as fair.`;
}

export type Missing = { title: string; text: string };

// Everything a reader could wrongly think is in the shares. The words have to be
// right before and after a project is turned in.
export function missingFrom(view: ReportView): Missing[] {
  const ratings = missingRatingsText(view);
  const notAgreed = view.people.reduce((sum, { tasks }) => sum + tasks.notAgreed, 0);
  const { neverJoined } = view;

  return [
    ...(ratings ? [{ title: "Teammates’ ratings", text: ratings }] : []),
    ...(notAgreed > 0
      ? [{ title: counted(notAgreed, "finished task"), text: `Not everyone agreed to ${notAgreed === 1 ? "it" : "them"}.` }]
      : []),
    ...view.otherWords.map(({ name, words, why }) => ({ title: `${name}: ${counted(words, "word")}`, text: why })),
    ...(neverJoined > 0
      ? [{ title: `${counted(neverJoined, "person", "people")} never joined`, text: "They were invited, but have no share here." }]
      : []),
  ];
}

function missingRatingsText(view: ReportView): string | null {
  const { on, counted: isCounted, raters, members } = view.ratings;
  if (isCounted || members < 2) return null;
  if (!on) return "They’re turned off for this project.";
  if (members < 3) return "They need at least 3 people.";

  const rated = raters === 0 ? "Nobody rated their teammates" : `${raters} of ${members} people rated their teammates`;
  if (readerOf(view) === "teacher") return `${rated}, and it takes at least 2.`;
  if (members === 3) return "In a group of 3 they would show who gave what, so only the teacher sees them.";
  return `${rated}, and ratings only count when everyone has.`;
}

// Students can have slightly different numbers from the teacher, who always gets
// the ratings. Null when they're the same.
export function differentForStudentsText({ ratings: { counted: isCounted, raters, members } }: ReportView): string | null {
  const studentsSeeThem = raters === members && members > 3;
  if (!isCounted || studentsSeeThem) return null;
  const why = members === 3 ? "in a group of 3 they would show who gave what" : `only ${raters} of ${members} people rated`;
  return `The teammates’ ratings are in the shares you see. They aren’t in the ones your students see, because ${why}. So theirs can be a little different.`;
}

// The teacher has the name right above it, and without it the sentence fits on
// one line. So the numbers of two people next to each other start at the same height.
export function standingText(
  isOwn: boolean,
  share: number,
  standing: NonNullable<PersonDetails["standing"]>,
  fairRange: ReportView["fairRange"],
): string {
  const [low, high] = fairRange;
  // The share on the page is a whole number, so at the edge of the range it can
  // look like it is on the other side.
  const looksLike = share < low ? "below" : share > high ? "above" : "inside";
  const isClear = looksLike === standing;
  const start = isOwn ? `Your share of ${share}%` : `${share}%`;
  const sentence = `${start} is ${isClear ? "" : "just "}${standing} the fair range of ${rangeText(fairRange)}.`;
  return isClear ? sentence : `${sentence} The ${share}% is rounded.`;
}

const EXAMPLE_GRADE = 80;

export function deductionText(deduction: number, reader: Reader, isOpen: boolean): string {
  const start = isOpen ? "If your group turned it in now, GroupSplit would suggest" : "GroupSplit suggests";
  const grade = Math.round(EXAMPLE_GRADE * (1 - deduction / 100));
  const decides = reader === "teacher" ? "It’s only a suggestion, and you decide." : "It’s only a suggestion, and your teacher decides.";
  return `${start} taking ${deduction}% off the grade: an ${EXAMPLE_GRADE} would become a ${grade}. ${decides}`;
}
