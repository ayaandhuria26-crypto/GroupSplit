import type { Flag, SignalName, TextPiece } from "@/backend/scoring/types";
import type { StoredReport, TaskTally } from "@/backend/report/types";
import type { FileKind } from "@/middle/files/rules";

export type { Flag, SignalName, StoredReport, TaskTally, TextPiece };

export type ReportViewer =
  // Somebody in the group.
  | { as: "student"; id: string }
  // The teacher, signed in with the address the group gave.
  | { as: "teacher" }
  // Anyone who has the teacher's link.
  | { as: "link" };

export type ReportPerson = {
  id: string;
  name: string;
  // Just the first name, unless two people share it.
  shortName: string;
  // Place among the members, for personClass().
  index: number;
  isViewer: boolean;
  // Whole percents that add up to 100, or null while there is nothing to go on.
  share: number | null;
  words: { wrote: number; edited: number; together: number };
  tasks: TaskTally;
  // Like "Wrote 42% of the group's words and finished 4 of 4 tasks on time."
  sentence: string;
};

export type SignalView = {
  name: SignalName;
  label: string;
  // Out of 100, for all five together.
  weight: number;
  // Null when there is nothing to show, and then note says why.
  percent: number | null;
  note: string | null;
  // How much it counts in this report, in percent. More than weight when
  // another one is missing, and 0 when it is missing itself.
  counts: number;
  // How much of the share comes from it. All five add up to the share.
  adds: number;
};

export type FlagView = { type: Flag["type"]; title: string; text: string };

// The part that only the person themself and the teacher see.
export type PersonDetails = {
  id: string;
  name: string;
  index: number;
  signals: SignalView[];
  // Where their share is, compared with the fair range.
  standing: "below" | "inside" | "above" | null;
  // Percent off the grade that the app suggests, or null.
  deduction: number | null;
  days: { day: string; words: number }[];
  flags: FlagView[];
};

// Who wrote something: a member by their short name, or somebody or something
// else ("Former member", "Before it was linked"). index is -1 for everyone who
// isn't in the group.
export type Writer = { name: string; index: number };

// Words nobody in the group gets credit for.
export type OtherWords = { name: string; words: number; why: string };

export type ReportFileView = {
  id: string;
  title: string;
  kind: FileKind | null;
  words: number;
  text: TextPiece[][];
  // Which line of the text each slide starts at. Empty when it isn’t a deck.
  slides: number[];
  // Sentences like "Jan 5, 4:10 PM to Jan 5, 6:00 PM: Google Drive was disconnected".
  gaps: string[];
};

export type ReportView = {
  madeAt: string;
  // The school days it covers.
  firstDay: string;
  lastDay: string;
  people: ReportPerson[];
  fairShare: number;
  fairRange: [low: number, high: number];
  // Whether the project uses ratings, whether the shares on this page include
  // them, and how many people rated.
  ratings: { on: boolean; counted: boolean; raters: number; members: number };
  neverJoined: number;
  otherWords: OtherWords[];
  // By id, for every writer in the text.
  writers: Record<string, Writer>;
  files: ReportFileView[];
  // Where the task sizes come from, as a sentence. Null without tasks.
  sizes: string | null;
  // A student gets only their own, the teacher everyone's, the link none.
  details: PersonDetails[];
};
