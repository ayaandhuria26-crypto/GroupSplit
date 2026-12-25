import type { Flag, PerPerson, SignalName, TextPiece } from "../scoring/types";
import type { SizeSource } from "../tasks/queries";

export type TaskTally = {
  total: number;
  done: number;
  onTime: number;
  // Finished, but not everybody agreed to the task, so it doesn't count yet.
  notAgreed: number;
};

export type StoredReportFile = {
  id: string;
  title: string;
  mimeType: string | null;
  // Words per person. A word that several people typed at once is split between
  // them in "wrote", and "together" says how much of "wrote" that was.
  wrote: PerPerson;
  edited: PerPerson;
  together: PerPerson;
  text: TextPiece[][];
  // Which line of the text each slide starts at. Projects that were turned in
  // before December 25, 2026 don’t have it.
  slides?: number[];
  // Times when nobody could look at the file.
  gaps: { from: string; to: string | null; reason: string }[];
};

// What everybody's part adds up to. There are two of these: one with the
// ratings, and one without them.
export type Split = {
  // Percent per member, adding up to 100.
  shares: PerPerson;
  // Percent off the grade, only for members below the fair range.
  deductions: PerPerson;
};

// Everything that was worked out about one project, for everybody. It has ids
// instead of names and no email addresses. The newest one of an open project is
// kept in the database, and turning a project in freezes it.
//
// It must never be sent to a page as it is: viewReport() in the middle layer
// decides who gets to see which part.
export type StoredReport = {
  madeAt: string;
  // In the order that gives everyone their colour.
  members: string[];
  // People who were invited and never joined.
  neverJoined: number;
  // The first and last school day it covers.
  firstDay: string;
  lastDay: string;
  weights: Record<SignalName, number>;
  // Whether this project uses ratings at all.
  ratingsOn: boolean;
  // How many members have rated all of their teammates.
  raters: number;
  signals: Record<SignalName, PerPerson | null>;
  // Null while there is nothing to go on yet.
  withRatings: Split | null;
  withoutRatings: Split | null;
  fairRange: [low: number, high: number];
  flags: Flag[];
  // Words typed or changed per school day.
  days: Record<string, PerPerson>;
  tasks: Record<string, TaskTally>;
  sizeSources: Partial<Record<SizeSource, number>>;
  files: StoredReportFile[];
};
