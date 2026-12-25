import "server-only";
import { createHash } from "node:crypto";
import type { TaskSize, TaskStatus } from "../tasks/queries";
import { encodeContent } from "../snapshots/store";
import { createSupabaseAdminClient } from "../supabase/admin";

// Writes a made-up project into the same tables as a real one, so every page
// and the scoring work with it as usual. Uses the secret key: the caller must
// have checked the demo password first (or be the job that cleans up).

// The names are the columns in the database. What is in it is decided in
// src/middle/demo.
export type DemoProject = {
  project: { id: string; name: string; class_name: string; due_date: string; created_by: string; created_at: string };
  // In the order they joined, the one who started the project first.
  members: { user_id: string; role: "creator" | "member"; joined_at: string; created_at: string }[];
  tasks: {
    id: string;
    title: string;
    description: string | null;
    size: TaskSize;
    owner_id: string | null;
    due_date: string;
    status: TaskStatus;
    created_at: string;
    completed_at: string | null;
    agreed_by: string[];
  }[];
  files: { id: string; external_id: string; title: string; mime_type: string; linked_by: string; linked_at: string }[];
  // Oldest first in each file.
  copies: { id: string; linked_item_id: string; taken_at: string; previous_check_at: string | null; text: string }[];
  edits: {
    linked_item_id: string;
    snapshot_id: string;
    user_id: string;
    type: "edit" | "before_tracking";
    occurred_at: string;
    size_of_change: number;
  }[];
  gaps: { linked_item_id: string; user_id: string; gap_from: string; gap_to: string; reason: string }[];
  ratings: { rater_id: string; ratee_id: string; points: number; created_at: string }[];
  excused: { user_id: string; day: string; reason: string; confirmed_by: string }[];
  together: { linked_item_id: string; section_ref: string; tagged_by: string; tagged_user_id: string }[];
  meeting: {
    id: string;
    created_by: string;
    topic: string;
    first_day: string;
    days: number;
    first_hour: number;
    last_hour: number;
    created_at: string;
  };
  meetingAnswers: { user_id: string; free: string[] }[];
  statuses: { user_id: string; kind: "stuck" | "busy"; note: string; until_day: string | null }[];
  checkins: { user_id: string; did: string; blockers: string | null; created_at: string }[];
  comments: { task_id: string | null; sender_id: string; body: string; sent_at: string; seen_by: string[] }[];
  reportComments: { user_id: string; body: string; created_at: string }[];
  takenOver: { actor_id: string; details: { task_id: string; title: string; from: string; to: string }; created_at: string }[];
};

// Stops at the first problem. Deleting the project takes back whatever is in
// the database by then.
export async function writeDemoProject(demo: DemoProject): Promise<void> {
  const admin = createSupabaseAdminClient();

  async function insert(table: string, rows: object[]): Promise<void> {
    const { error } = await admin.from(table).insert(rows.map((row) => ({ ...row, project_id: demo.project.id })));
    if (error) throw new Error(`writeDemoProject, ${table}: ${error.message}`);
  }

  const { error } = await admin.from("projects").insert({ ...demo.project, is_demo: true });
  if (error) throw new Error(`writeDemoProject: ${error.message}`);

  await insert("members", demo.members);
  await Promise.all([
    insert("tasks", demo.tasks.map((task) => ({ ...task, size_source: "group_agreed" }))),
    insert("linked_items", demo.files.map((file) => ({ ...file, provider: "google" }))),
  ]);
  await Promise.all([
    ...demo.tasks.map(writeAgreement),
    insert("snapshots", demo.copies.map(toSnapshot)).then(() => insert("activity_events", demo.edits)),
    insert("tracking_state", trackingState(demo)),
    insert("tracking_gaps", demo.gaps),
    insert("peer_ratings", demo.ratings),
    insert("excused_days", demo.excused),
    insert("together_tags", demo.together),
    insert("meetings", [demo.meeting]).then(() => writeMeetingAnswers(demo)),
    insert("statuses", demo.statuses),
    insert("checkins", demo.checkins),
    insert("messages", demo.comments),
    insert("report_comments", demo.reportComments),
    insert("audit_log", demo.takenOver.map((change) => ({ ...change, action: "task_reassigned" }))),
  ]);
}

// These belong to the meeting, not directly to the project.
async function writeMeetingAnswers({ meeting, meetingAnswers }: DemoProject): Promise<void> {
  const rows = meetingAnswers.map((answer) => ({ ...answer, meeting_id: meeting.id }));
  const { error } = await createSupabaseAdminClient().from("meeting_answers").insert(rows);
  if (error) throw new Error(`writeMeetingAnswers: ${error.message}`);
}

// A new task always starts without agreement, and one that is new and done was
// finished right now. So the real values need a second step.
async function writeAgreement({ id, agreed_by, completed_at }: DemoProject["tasks"][number]): Promise<void> {
  const { error } = await createSupabaseAdminClient().from("tasks").update({ agreed_by, completed_at }).eq("id", id);
  if (error) throw new Error(`writeAgreement: ${error.message}`);
}

function toSnapshot({ text, ...copy }: DemoProject["copies"][number]) {
  return { ...copy, content_gz: encodeContent(text), content_sha256: sha256(text) };
}

// What the regular check would remember about each file.
function trackingState({ files, copies }: DemoProject) {
  return files.map((file) => {
    const last = copies.findLast((copy) => copy.linked_item_id === file.id);
    return {
      linked_item_id: file.id,
      last_attempt_at: last?.taken_at,
      last_success_at: last?.taken_at,
      file_modified_at: last?.taken_at,
      content_sha256: last && sha256(last.text),
    };
  });
}

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

// The projects these accounts started. One whose starter is gone is on the list
// too, because nobody is left who could open it.
export async function listDemoProjects(starterIds: string[]): Promise<string[]> {
  const { data, error } = await createSupabaseAdminClient()
    .from("projects")
    .select("id")
    .eq("is_demo", true)
    .or(`created_by.is.null,created_by.in.(${starterIds.join(",")})`)
    .returns<{ id: string }[]>();
  if (error) throw new Error(`listDemoProjects: ${error.message}`);
  return (data ?? []).map((row) => row.id);
}
