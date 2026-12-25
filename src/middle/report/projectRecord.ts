import type { ReportRows } from "@/backend/report/rows";
import { COMPLEXITY, type FileRecord, type ProjectRecord } from "@/backend/scoring/types";
import { datesBetween, endOfSchoolDay, schoolDay } from "@/middle/projects/schoolDay";
import { togetherEditors } from "@/middle/together/editors";

// Turns what the database has about a project into the question for scoring/.

// Writers who aren't somebody in the group. People who used an account that
// nobody in the group signs in with are "outside-1", "outside-2" and so on.
export const BEFORE_LINKING = "before";
export const UNKNOWN = "unknown";
export const OUTSIDE = "outside-";

type Edit = ReportRows["edits"][number];
type Copy = ReportRows["copies"][number];

export function projectRecord(rows: ReportRows, now: Date): ProjectRecord {
  const { project } = rows;
  const members = joinedMembers(rows);
  const editorOf = editorIds(rows);
  const editsOf = Map.groupBy(rows.edits, (edit) => edit.snapshot_id);
  const copiesOf = Map.groupBy(rows.copies, (copy) => copy.linked_item_id);

  return {
    members,
    weights: project.scoring_weights,
    days: datesBetween(dayOf(project.created_at), schoolDay(now)),
    started: timeOf(project.created_at),
    deadline: project.due_date && endOfSchoolDay(project.due_date).toISOString(),
    files: rows.files.map(({ id }) =>
      fileRecord(id, copiesOf.get(id) ?? [], (copy) =>
        togetherEditors((editsOf.get(copy.id) ?? []).map(editorOf), id, dayOf(copy.taken_at), rows.together),
      ),
    ),
    events: rows.edits.map((edit) => ({
      user: editorOf(edit),
      day: dayOf(edit.occurred_at),
      type: edit.type,
      file: edit.linked_item_id,
      time: timeOf(edit.occurred_at),
    })),
    tasks: rows.tasks.map((task) => ({
      owner: task.owner_id,
      complexity: COMPLEXITY[task.size],
      completed_day: task.completed_at && dayOf(task.completed_at),
      due_date: task.due_date,
      agreed: members.every((member) => task.agreed_by.includes(member)),
      finished: task.completed_at && timeOf(task.completed_at),
    })),
    ratings: completeRatings(rows, members),
    excused: rows.excused.map(({ user_id, day }) => ({ user: user_id, day })),
    checkins: rows.checkins.map(({ user_id, created_at }) => ({ user: user_id, day: dayOf(created_at) })),
    messages: rows.comments.map(({ sender_id, sent_at, task_id }) => ({
      user: sender_id ?? UNKNOWN,
      day: dayOf(sent_at),
      task_id,
    })),
    nudges: rows.nudges.map(({ to_id, status }) => ({ user: to_id, answered: status === "answered" })),
  };
}

export function joinedMembers({ members }: Pick<ReportRows, "members">): string[] {
  return members.flatMap(({ user_id, joined_at }) => (user_id && joined_at ? [user_id] : []));
}

// Everyone in the group who rated all of their current teammates. A rating from
// before somebody joined would give that person nothing, so it has to be redone.
function completeRatings({ project, ratings }: ReportRows, members: string[]): ProjectRecord["ratings"] {
  if (!project.peer_rating_enabled) return [];

  const rated = new Set(ratings.map(({ rater_id, ratee_id }) => `${rater_id} ${ratee_id}`));
  const isComplete = (rater: string) =>
    members.every((member) => member === rater || rated.has(`${rater} ${member}`));

  return ratings
    .filter(({ rater_id }) => members.includes(rater_id) && isComplete(rater_id))
    .map(({ rater_id, ratee_id, points }) => ({ rater: rater_id, ratee: ratee_id, points }));
}

function fileRecord(id: string, copies: Copy[], editorsOf: (copy: Copy) => string[]): FileRecord {
  const lineNumbers = new Map<string, number>();
  const numberOf = (line: string) => {
    const number = lineNumbers.get(line) ?? lineNumbers.size;
    lineNumbers.set(line, number);
    return number;
  };

  const records = copies.map((copy, index) => ({
    lines: copy.text.split("\n").map(numberOf),
    // Nobody gets credit for what was already there when the file was linked.
    editors: index === 0 ? [BEFORE_LINKING] : editorsOf(copy),
    day: dayOf(copy.taken_at),
    time: timeOf(copy.taken_at),
    checked_before: copy.previous_check_at && timeOf(copy.previous_check_at),
  }));

  return { id, lines: [...lineNumbers.keys()], copies: records };
}

// Finds out who made an edit. Somebody may have worked in a file before they
// joined, or with an account that nobody in the group signs in with, and then
// only the email address was saved. Addresses never go into a report.
function editorIds({ members, edits }: ReportRows): (edit: Edit) => string {
  const ids = new Map<string, string>();
  for (const { user_id, joined_at, profile } of members) {
    if (user_id && joined_at && profile) ids.set(profile.school_email.toLowerCase(), user_id);
  }

  let outsiders = 0;
  for (const { external_editor_email } of edits) {
    const email = external_editor_email?.toLowerCase();
    if (email && !ids.has(email)) ids.set(email, `${OUTSIDE}${++outsiders}`);
  }

  return ({ user_id, external_editor_email }) =>
    user_id ?? ids.get(external_editor_email?.toLowerCase() ?? "") ?? UNKNOWN;
}

function dayOf(moment: string): string {
  return schoolDay(new Date(moment));
}

// The database writes a moment as "2027-01-15T14:00:00+00:00", and leaves out
// the fraction when it is zero. scoring/ compares moments as text, so they all
// have to look the same.
function timeOf(moment: string): string {
  return new Date(moment).toISOString();
}
