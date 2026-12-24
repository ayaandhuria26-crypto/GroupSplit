import { listOf } from "@/middle/tasks/names";
import type { Flag, FlagView } from "./types";

// What a flag says. A flag only points at something worth a look, so the words
// never blame anyone, and where there's an innocent reason they name it.

type Names = {
  person: (id: string) => string;
  file: (id: string) => string;
};

const RATING_FLAGS: Flag["type"][] = ["rated_each_other", "odd_rater", "ratings_differ"];

// These say something about how people were rated, so only the teacher sees them.
export function isAboutRatings(flag: Flag): boolean {
  return RATING_FLAGS.includes(flag.type);
}

export function flagView(flag: Flag, names: Names): FlagView {
  return { type: flag.type, ...flagWords(flag, names) };
}

function flagWords(flag: Flag, names: Names): Omit<FlagView, "type"> {
  switch (flag.type) {
    case "big_block": {
      const blocks = flag.evidence.blocks.map(
        ({ file, day, words }) => `${words} words in “${names.file(file)}” on ${dayText(day)}`,
      );
      return {
        title: "A lot of text at once",
        text: `${listOf(blocks)}, faster than people type. It may have been typed offline or in another file first.`,
      };
    }
    case "tiny_edits":
      return {
        title: "Many tiny edits",
        text: `${flag.evidence.tiny} of ${flag.evidence.edits} edits changed only a few words.`,
      };
    case "last_day":
      return {
        title: "Everything on the last day",
        text: `The first edit or finished task was on ${momentText(flag.evidence.first)}.`,
      };
    case "mostly_deleted":
      return {
        title: "Most of the writing was deleted",
        text: `Other people deleted ${wordCount(flag.evidence.deleted)}. ${wordCount(flag.evidence.written)} were written in total.`,
      };
    case "deleted_others": {
      const whose = Object.entries(flag.evidence.whose).map(([id, words]) => `${wordCount(words)} by ${names.person(id)}`);
      return { title: "Deleted a teammate’s words", text: `${listOf(whose)}. They weren’t put back.` };
    }
    case "rated_each_other":
      return {
        title: "Two people rated each other very high",
        text: `Most of the points went back and forth with ${names.person(flag.evidence.with)}. The work on record doesn’t explain it.`,
      };
    case "odd_rater":
      return {
        title: "Rated very differently from the others",
        text: `${flag.evidence.points} of the 100 points went to other people than the rest of the group would have chosen.`,
      };
    case "ratings_differ":
      return {
        title: "The ratings and the work don’t match",
        text: `Teammates’ ratings say ${flag.evidence.ratings}%. The work on record says ${flag.evidence.work}%.`,
      };
  }
}

function wordCount(words: number): string {
  return `${words} ${words === 1 ? "word" : "words"}`;
}

const dayFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function dayText(day: string): string {
  return dayFormat.format(new Date(`${day}T00:00:00Z`));
}

const momentFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function momentText(moment: string): string {
  return momentFormat.format(new Date(moment));
}
