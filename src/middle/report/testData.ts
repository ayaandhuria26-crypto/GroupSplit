import type { ReportRows } from "@/backend/report/rows";
import type { StoredReport } from "@/backend/report/types";

type Rows<Name extends keyof ReportRows> = ReportRows[Name] extends (infer Row)[] ? Row : never;

export function member(user_id: string, overrides: Partial<Rows<"members">> = {}): Rows<"members"> {
  return { user_id, joined_at: "2027-01-04T15:00:00+00:00", profile: { school_email: `${user_id}@school.example` }, ...overrides };
}

export function task(owner_id: string | null, overrides: Partial<Rows<"tasks">> = {}): Rows<"tasks"> {
  return {
    owner_id,
    size: "M",
    size_source: "group_agreed",
    status: "todo",
    due_date: null,
    agreed_by: ["maya", "leo", "sam"],
    completed_at: null,
    ...overrides,
  };
}

export function copy(id: string, taken_at: string, text: string, overrides: Partial<Rows<"copies">> = {}): Rows<"copies"> {
  return { id, linked_item_id: "essay", taken_at, previous_check_at: null, text, ...overrides };
}

export function edit(user_id: string | null, snapshot_id: string | null, overrides: Partial<Rows<"edits">> = {}): Rows<"edits"> {
  return {
    linked_item_id: "essay",
    snapshot_id,
    user_id,
    external_editor_email: null,
    type: "edit",
    occurred_at: "2027-01-05T15:00:00+00:00",
    ...overrides,
  };
}

// Maya, Leo and Sam, with one linked essay and nothing in it yet.
export function rows(overrides: Partial<ReportRows> = {}): ReportRows {
  return {
    project: {
      created_at: "2027-01-04T15:00:00+00:00",
      due_date: "2027-01-15",
      scoring_weights: { content: 35, tasks: 30, peer: 20, activity: 10, communication: 5 },
      peer_rating_enabled: true,
    },
    members: [member("maya"), member("leo"), member("sam")],
    tasks: [],
    files: [{ id: "essay", title: "History essay", mime_type: "application/vnd.google-apps.document" }],
    copies: [],
    edits: [],
    gaps: [],
    ratings: [],
    excused: [],
    checkins: [],
    comments: [],
    nudges: [],
    together: [],
    ...overrides,
  };
}

// Everyone's 100 points, like { maya: { leo: 60, sam: 40 } }.
export function ratings(given: Record<string, Record<string, number>>): ReportRows["ratings"] {
  return Object.entries(given).flatMap(([rater_id, points]) =>
    Object.entries(points).map(([ratee_id, amount]) => ({ rater_id, ratee_id, points: amount })),
  );
}

// A finished report about four people. Maya wrote the most, Alex hardly anything.
export function storedReport(overrides: Partial<StoredReport> = {}): StoredReport {
  const members = ["maya", "leo", "sam", "alex"];
  const tally = { total: 2, done: 2, onTime: 2, notAgreed: 0 };
  return {
    madeAt: "2027-01-15T20:00:00.000Z",
    members,
    neverJoined: 0,
    firstDay: "2027-01-04",
    lastDay: "2027-01-15",
    weights: { content: 35, tasks: 30, peer: 20, activity: 10, communication: 5 },
    ratingsOn: true,
    raters: 4,
    signals: {
      content: { maya: 50, leo: 25, sam: 20, alex: 5 },
      tasks: { maya: 25, leo: 25, sam: 25, alex: 25 },
      peer: { maya: 40, leo: 30, sam: 25, alex: 5 },
      activity: { maya: 30, leo: 30, sam: 30, alex: 10 },
      communication: null,
    },
    withRatings: { shares: { maya: 38.2, leo: 27.4, sam: 24.1, alex: 10.3 }, deductions: { alex: 21 } },
    withoutRatings: { shares: { maya: 37.3, leo: 25.7, sam: 23.3, alex: 13.7 }, deductions: { alex: 11 } },
    fairRange: [17.5, 32.5],
    flags: [
      { member: "alex", type: "tiny_edits", evidence: { tiny: 30, edits: 31 } },
      { member: "alex", type: "ratings_differ", evidence: { ratings: 5, work: 22 } },
      { member: "maya", type: "deleted_others", evidence: { whose: { leo: 80 } } },
    ],
    days: { maya: { "2027-01-05": 300.4 }, leo: { "2027-01-06": 100 }, sam: {}, alex: { "2027-01-14": 12 } },
    tasks: { maya: tally, leo: tally, sam: tally, alex: tally },
    sizeSources: { group_agreed: 8 },
    files: [
      {
        id: "essay",
        title: "History essay",
        mimeType: "application/vnd.google-apps.document",
        wrote: { maya: 300, leo: 150, sam: 120, alex: 30, before: 40 },
        edited: { sam: 12 },
        together: { leo: 10, sam: 10 },
        text: [[{ by: ["maya"], edited: ["sam"], text: "Dust storms buried farms." }]],
        gaps: [],
      },
    ],
    ...overrides,
  };
}
