import { randomUUID } from "node:crypto";
import type { DemoProject } from "@/backend/demo/project";
import { mimeTypeFor } from "@/middle/files/rules";
import { hourOn } from "@/middle/meetings/hours";
import { addDays } from "@/middle/projects/addDays";
import { changedLength } from "@/middle/snapshots/changes";
import { calendar, LAST_DAY, type Calendar } from "./calendar";
import { demoFileId } from "./fileIds";
import { FILES, type DemoFile } from "./files";
import {
  BUSY,
  CHECKINS,
  COMMENTS,
  DAYS_OFF,
  JOINED,
  MEETING,
  PEOPLE,
  PROJECT,
  RATINGS,
  REPORT_COMMENT,
  TAKEN_OVER,
  TASKS,
  TOGETHER,
  VISITOR,
  type DemoTask,
  type Person,
  type TaskKey,
  type When,
} from "./story";
import { CHECK_EVERY_MS } from "./typing";

// Turns the story into rows for the database: real ids for the people, and
// dates counted back from today.
export function demoProject(ids: Record<Person, string>, now: Date): DemoProject {
  const { date, moment } = calendar(now);
  const at = ([day, time]: When) => moment(day, time).toISOString();
  const taskIds = Object.fromEntries(Object.keys(TASKS).map((key) => [key, randomUUID()])) as Record<TaskKey, string>;
  const files = FILES.map((file) => fileRows(file, ids, moment));

  return {
    project: {
      id: randomUUID(),
      name: PROJECT.name,
      class_name: PROJECT.class_name,
      due_date: date(PROJECT.dueDay),
      created_by: ids[VISITOR],
      created_at: at(JOINED[VISITOR]),
    },
    members: PEOPLE.map((person) => ({
      user_id: ids[person],
      role: person === VISITOR ? "creator" : "member",
      joined_at: at(JOINED[person]),
      created_at: at(JOINED[person]),
    })),
    tasks: Object.entries<DemoTask>(TASKS).map(([key, task]) => ({
      id: taskIds[key as TaskKey],
      title: task.title,
      description: task.description ?? null,
      size: task.size,
      owner_id: task.owner ? ids[task.owner] : null,
      due_date: date(task.dueDay),
      status: task.finished ? "done" : "todo",
      created_at: at(task.added),
      completed_at: task.finished ? at(task.finished) : null,
      agreed_by: (task.agreed ?? PEOPLE).map((person) => ids[person]),
    })),
    files: files.map(({ file }) => file),
    copies: files.flatMap(({ copies }) => copies),
    edits: files.flatMap(({ edits }) => edits),
    gaps: files.flatMap(({ gaps }) => gaps),
    ratings: RATINGS.flatMap(({ by, when, points }) =>
      (Object.keys(points) as Person[]).map((teammate) => ({
        rater_id: ids[by],
        ratee_id: ids[teammate],
        points: points[teammate] ?? 0,
        created_at: at(when),
      })),
    ),
    // A real group's teacher confirms these. This group has none.
    excused: DAYS_OFF.flatMap(({ person, days, reason }) =>
      days.map((day) => ({ user_id: ids[person], day: date(day), reason, confirmed_by: ids[VISITOR] })),
    ),
    together: TOGETHER.map((tag) => ({
      linked_item_id: files[tag.file].file.id,
      section_ref: date(tag.day),
      tagged_by: ids[tag.by],
      tagged_user_id: ids[tag.with],
    })),
    meeting: {
      id: randomUUID(),
      created_by: ids[MEETING.by],
      topic: MEETING.topic,
      first_day: date(LAST_DAY + 1),
      days: MEETING.days,
      first_hour: MEETING.from,
      last_hour: MEETING.until,
      created_at: at(MEETING.when),
    },
    meetingAnswers: Object.entries(MEETING.free).map(([person, days]) => ({
      user_id: ids[person as Person],
      free: days.flatMap((hours, index) => hours.map((hour) => hourOn(addDays(date(LAST_DAY + 1), index), hour))),
    })),
    statuses: [{ user_id: ids[BUSY.person], kind: "busy", note: BUSY.note, until_day: date(BUSY.until) }],
    checkins: CHECKINS.map(({ by, when, did, blockers }) => ({
      user_id: ids[by],
      did,
      blockers: blockers ?? null,
      created_at: at(when),
    })),
    // The visitor hasn't seen the newest message yet.
    comments: COMMENTS.map(({ by, when, task, body }, index) => ({
      task_id: task && taskIds[task],
      sender_id: ids[by],
      body,
      sent_at: at(when),
      seen_by: PEOPLE.filter((person) => person !== by && !(person === VISITOR && index === COMMENTS.length - 1)).map(
        (person) => ids[person],
      ),
    })),
    reportComments: [{ user_id: ids[REPORT_COMMENT.by], body: REPORT_COMMENT.body, created_at: at(REPORT_COMMENT.when) }],
    takenOver: TAKEN_OVER.map(({ task, from, to, when }) => ({
      actor_id: ids[to],
      details: { task_id: taskIds[task], title: TASKS[task].title, from: ids[from], to: ids[to] },
      created_at: at(when),
    })),
  };
}

type FileRows = { file: DemoProject["files"][number] } & Pick<DemoProject, "copies" | "edits" | "gaps">;

// Goes through everything people did in a file and saves a copy at each check,
// the way the regular check of a real file does.
function fileRows(
  { title, kind, linked, start, steps, gap }: DemoFile,
  ids: Record<Person, string>,
  moment: Calendar["moment"],
): FileRows {
  const id = randomUUID();
  const copies: DemoProject["copies"] = [];
  const edits: DemoProject["edits"] = [];

  function save(text: string, takenAt: Date, previousCheckAt: Date | null, by: Person[], type: "edit" | "before_tracking") {
    const copyId = randomUUID();
    const size = type === "edit" ? changedLength(copies[copies.length - 1].text, text) : 0;
    copies.push({
      id: copyId,
      linked_item_id: id,
      taken_at: takenAt.toISOString(),
      previous_check_at: previousCheckAt && previousCheckAt.toISOString(),
      text,
    });
    for (const [index, person] of by.entries()) {
      edits.push({
        linked_item_id: id,
        snapshot_id: copyId,
        user_id: ids[person],
        type,
        occurred_at: before(takenAt, (index + 1) * 20_000).toISOString(),
        size_of_change: Math.round(size / by.length),
      });
    }
  }

  const linkedAt = moment(linked.day, linked.time);
  save(start, linkedAt, null, [linked.by], "before_tracking");

  const notTracked = gap && { from: moment(gap.day, gap.from), to: moment(gap.day, gap.to) };
  let text = start;
  for (const step of steps) {
    for (const [index, change] of step.changes.entries()) {
      const takenAt = new Date(moment(step.day, step.time).getTime() + index * CHECK_EVERY_MS);
      const isAfterGap = notTracked?.to.getTime() === takenAt.getTime();
      text = change(text);
      save(text, takenAt, isAfterGap ? notTracked.from : before(takenAt, CHECK_EVERY_MS), step.by, "edit");
    }
  }

  return {
    // There is no such file at Google. Nothing in a demo ever opens it.
    file: {
      id,
      external_id: demoFileId(id),
      title,
      mime_type: mimeTypeFor(kind),
      linked_by: ids[linked.by],
      linked_at: linkedAt.toISOString(),
    },
    copies,
    edits,
    gaps: notTracked
      ? [
          {
            linked_item_id: id,
            user_id: ids[linked.by],
            gap_from: notTracked.from.toISOString(),
            gap_to: notTracked.to.toISOString(),
            reason: "google_disconnected",
          },
        ]
      : [],
  };
}

function before(moment: Date, milliseconds: number): Date {
  return new Date(moment.getTime() - milliseconds);
}
