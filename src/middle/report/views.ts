import { gapText } from "@/middle/files/tracking";
import { fileKind } from "@/middle/files/rules";
import { flagView, isAboutRatings } from "./flagTexts";
import { BEFORE_LINKING, OUTSIDE, UNKNOWN } from "./projectRecord";
import { missingSignalText, SIGNAL_LABELS, sizeSourceText, workSentence } from "./sentences";
import { partsOf, wholePercents } from "./wholePercents";
import type { PersonDetails, ReportView, ReportViewer, SignalName, StoredReport, Writer } from "./types";

// Picks what one person gets to see out of everything that was worked out.
//
// Everyone in the group sees the shares, the words and the marked text. Signals,
// words per day, flags and suggested deductions are only for the person they are
// about and for the teacher. The link can be passed on, so it shows none of those.

const FORMER_MEMBER = "Former member";
const FEWEST_RATERS = 3;

export function viewReport(
  report: StoredReport,
  names: ReadonlyMap<string, string>,
  viewer: ReportViewer,
): ReportView {
  const { members, files } = report;
  const memberNames = numbered(members.map((id) => names.get(id) ?? FORMER_MEMBER));
  const shortNames = firstNames(memberNames);
  const writers = writersOf(report, shortNames);

  const counted = report.signals.peer !== null && maySeeRatings(report, viewer);
  const split = counted ? report.withRatings : report.withoutRatings;
  const shares = split && wholePercents(members.map((id) => split.shares[id]));

  const wordsOf = (id: string, kind: "wrote" | "edited" | "together") =>
    files.reduce((sum, file) => sum + (file[kind][id] ?? 0), 0);
  const wrote = members.map((id) => wordsOf(id, "wrote"));
  const wroteSomething = wrote.some((words) => words > 0);
  const partOfWords = wholePercents(wrote);

  return {
    madeAt: report.madeAt,
    firstDay: report.firstDay,
    lastDay: report.lastDay,
    people: members.map((id, index) => ({
      id,
      name: memberNames[index],
      shortName: shortNames[index],
      index,
      isViewer: viewer.as === "student" && viewer.id === id,
      share: shares && shares[index],
      words: {
        wrote: Math.round(wrote[index]),
        edited: Math.round(wordsOf(id, "edited")),
        together: Math.round(wordsOf(id, "together")),
      },
      tasks: report.tasks[id],
      sentence: workSentence({
        percent: wroteSomething ? partOfWords[index] : null,
        words: wrote[index],
        tasks: report.tasks[id],
      }),
    })),
    fairShare: 100 / members.length,
    fairRange: report.fairRange,
    ratings: { on: report.ratingsOn, counted, raters: report.raters, members: members.length },
    neverJoined: report.neverJoined,
    otherWords: Object.keys(writers)
      .filter((id) => !members.includes(id))
      .map((id) => ({ name: writers[id].name, words: Math.round(wordsOf(id, "wrote")), why: whyNotCounted(id) }))
      .filter(({ words }) => words > 0),
    writers,
    files: files.map(({ id, title, mimeType, wrote, text, slides = [], gaps }) => ({
      id,
      title,
      kind: fileKind(mimeType),
      words: Math.round(Object.values(wrote).reduce((sum, words) => sum + words, 0)),
      text,
      slides,
      gaps: gaps.map(gapText),
    })),
    sizes: sizeSourceText(report.sizeSources),
    details: members
      .map((id, index) => ({ id, index }))
      .filter(({ id }) => viewer.as === "teacher" || (viewer.as === "student" && viewer.id === id))
      .map(({ id, index }) => personDetails(id, index)),
  };

  function personDetails(id: string, index: number): PersonDetails {
    const share = split?.shares[id];
    const [low, high] = report.fairRange;

    // Not the order of the weights: the database gives those back in its own order.
    const signals = Object.keys(SIGNAL_LABELS) as SignalName[];
    const percents = signals.map((name) => (name === "peer" && !counted ? undefined : report.signals[name]?.[id]));
    // One without data is left out, and the others count more.
    const counts = signals.map((name, i) => (percents[i] === undefined ? 0 : report.weights[name]));
    const adds = partsOf((shares && shares[index]) ?? 0, percents.map((percent, i) => (percent ?? 0) * counts[i]));

    return {
      id,
      name: memberNames[index],
      index,
      signals: signals.map((name, i) => {
        const percent = percents[i];
        return {
          name,
          label: SIGNAL_LABELS[name],
          weight: report.weights[name],
          percent: percent === undefined ? null : Math.round(percent),
          note: percent === undefined ? missingSignalText(name, report) : null,
          counts: wholePercents(counts)[i],
          adds: adds[i],
        };
      }),
      standing: share === undefined ? null : share < low ? "below" : share > high ? "above" : "inside",
      deduction: split?.deductions[id] ?? null,
      // They come file by file, and a page lists them by date.
      days: Object.entries(report.days[id] ?? {})
        .map(([day, words]) => ({ day, words: Math.round(words) }))
        .sort((a, b) => a.day.localeCompare(b.day)),
      flags: report.flags
        .filter((flag) => flag.member === id && (viewer.as === "teacher" || !isAboutRatings(flag)))
        .map((flag) =>
          flagView(flag, {
            person: (other) => writers[other]?.name ?? FORMER_MEMBER,
            file: (file) => files.find(({ id }) => id === file)?.title ?? "a file",
          }),
        ),
    };
  }
}

// Ratings are private. Someone who knows the other numbers could work out what
// a teammate gave them, unless it's mixed with what enough others gave.
function maySeeRatings({ members, raters }: StoredReport, viewer: ReportViewer): boolean {
  if (viewer.as === "teacher") return true;
  return raters === members.length && members.length - 1 >= FEWEST_RATERS;
}

function writersOf({ members, files }: StoredReport, shortNames: string[]): Record<string, Writer> {
  const writers: Record<string, Writer> = Object.fromEntries(
    members.map((id, index) => [id, { name: shortNames[index], index }]),
  );

  const others = new Set(files.flatMap(({ wrote, edited }) => [...Object.keys(wrote), ...Object.keys(edited)]));
  const outside = [...others].filter((id) => !(id in writers));
  const outsideNames = numbered(outside.map(outsideName));
  outside.forEach((id, i) => {
    writers[id] = { name: outsideNames[i], index: -1 };
  });
  return writers;
}

function outsideName(id: string): string {
  if (id === BEFORE_LINKING) return "Before it was linked";
  if (id === UNKNOWN) return "Unknown editor";
  return id.startsWith(OUTSIDE) ? "Unlinked editor" : FORMER_MEMBER;
}

function whyNotCounted(id: string): string {
  if (id === BEFORE_LINKING) return "Nobody gets credit for what was already there.";
  if (id === UNKNOWN) return "Google didn’t say who typed them.";
  return id.startsWith(OUTSIDE)
    ? "Nobody in the group signs in with the Google account that typed them."
    : "This person isn’t in the group any more.";
}

// "Former member" twice in one report would look like the same person.
function numbered(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((name) => {
    const isGeneral = name === FORMER_MEMBER || name === "Unlinked editor";
    if (!isGeneral || names.filter((other) => other === name).length === 1) return name;
    const number = (seen.get(name) ?? 0) + 1;
    seen.set(name, number);
    return `${name} ${number}`;
  });
}

function firstNames(names: string[]): string[] {
  const first = (name: string) => name.trim().split(/\s+/)[0];
  return names.map((name) => {
    if (name.startsWith(FORMER_MEMBER)) return name;
    const isShared = names.filter((other) => first(other) === first(name)).length > 1;
    return isShared ? name : first(name);
  });
}
