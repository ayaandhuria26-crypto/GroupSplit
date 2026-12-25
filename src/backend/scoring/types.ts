// The two questions the site asks the Python code in scoring/, and the answers.
// People are always ids. Every moment is written the way toISOString() does it,
// because the Python code compares them as text.

// Sizes on the task board, by the names scoring/autosplit.py uses.
export const COMPLEXITY = { S: "Simple", M: "Moderate", L: "Complex" } as const;
export type Complexity = (typeof COMPLEXITY)[keyof typeof COMPLEXITY];

export type SplitTask = { task_id: string; complexity: Complexity; owner: string | null };

export type SignalName = "content" | "tasks" | "peer" | "activity" | "communication";

export type ProjectRecord = {
  // In the order they joined.
  members: string[];
  weights: Record<SignalName, number>;
  // Every school day of the project so far, like "2027-01-15".
  days: string[];
  started: string;
  deadline: string | null;
  files: FileRecord[];
  events: { user: string; day: string; type: string; file: string; time: string }[];
  tasks: {
    owner: string | null;
    complexity: Complexity;
    completed_day: string | null;
    due_date: string | null;
    // By everyone who is in the group now.
    agreed: boolean;
    finished: string | null;
  }[];
  ratings: { rater: string; ratee: string; points: number }[];
  excused: { user: string; day: string }[];
  checkins: { user: string; day: string }[];
  messages: { user: string; day: string; task_id: string | null }[];
  nudges: { user: string; answered: boolean }[];
};

export type FileRecord = {
  id: string;
  // Each line of text is sent once. A copy lists the numbers of its lines.
  lines: string[];
  copies: {
    lines: number[];
    editors: string[];
    day: string;
    time: string;
    // The check before this one, or null when that isn't known.
    checked_before: string | null;
  }[];
};

// Percent or words for each person.
export type PerPerson = Record<string, number>;

export type TextPiece = { by: string[]; edited: string[]; text: string };

export type Flag = { member: string } & (
  | { type: "big_block"; evidence: { blocks: { file: string; day: string; words: number }[] } }
  | { type: "tiny_edits"; evidence: { tiny: number; edits: number } }
  | { type: "last_day"; evidence: { first: string } }
  | { type: "mostly_deleted"; evidence: { deleted: number; written: number } }
  | { type: "deleted_others"; evidence: { whose: PerPerson } }
  | { type: "rated_each_other"; evidence: { with: string } }
  | { type: "odd_rater"; evidence: { points: number } }
  | { type: "ratings_differ"; evidence: { ratings: number; work: number } }
);

export type ScoringResult = {
  // Null for a signal that has nothing to go on yet.
  signals: Record<SignalName, PerPerson | null>;
  // Null when no signal has anything.
  shares: PerPerson | null;
  // The same without the ratings.
  evidence: PerPerson | null;
  fair_range: [low: number, high: number];
  // Percent off the grade. Nobody inside the fair range is in it.
  deductions: PerPerson;
  evidence_deductions: PerPerson;
  // slides says which line of the text each slide starts at. Empty for a Doc.
  files: { id: string; wrote: PerPerson; edited: PerPerson; shared: PerPerson; text: TextPiece[][]; slides: number[] }[];
  // Words typed or changed per day.
  days: Record<string, PerPerson>;
  flags: Flag[];
};
