import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// These take the signed-in person's own client, so row-level security decides
// what they can read. The deletions, which need more rights, are in deletion.ts.

export async function updateProfileName(supabase: SupabaseClient, userId: string, name: string): Promise<void> {
  const { data, error } = await supabase.from("profiles").update({ name }).eq("id", userId).select("id");
  if (error) throw new Error(`updateProfileName: ${error.message}`);
  if (data.length === 0) throw new Error("updateProfileName: no profile was changed");
}

export type ProjectPeople = {
  id: string;
  name: string;
  classId: string | null;
  // People who can open the project now: not former members or open invites.
  memberIds: string[];
};

export async function listProjectPeople(supabase: SupabaseClient): Promise<ProjectPeople[]> {
  const { data, error } = await supabase
    .from("projects")
    .select("id, name, class_id, members(user_id, joined_at)")
    .order("created_at")
    .returns<
      {
        id: string;
        name: string;
        class_id: string | null;
        members: { user_id: string | null; joined_at: string | null }[];
      }[]
    >();
  if (error) throw new Error(`listProjectPeople: ${error.message}`);

  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    classId: row.class_id,
    memberIds: row.members.flatMap((member) => (member.user_id && member.joined_at ? [member.user_id] : [])),
  }));
}

// One person's rows, as the database returns them. middle/account/myData.ts
// turns them into the file they download.
export type OwnRows = {
  profile: { name: string; role: string; created_at: string } | null;
  memberships: {
    user_id: string | null;
    project_id: string;
    joined_at: string | null;
    project: {
      name: string;
      class_name: string | null;
      due_date: string | null;
      status: string;
      created_by: string | null;
    };
  }[];
  tasks: {
    owner_id: string | null;
    project_id: string;
    title: string;
    description: string | null;
    size: "S" | "M" | "L";
    status: "todo" | "doing" | "done";
    due_date: string | null;
    created_at: string;
    completed_at: string | null;
  }[];
  files: {
    linked_by: string | null;
    project_id: string;
    title: string | null;
    mime_type: string | null;
    external_id: string;
    linked_at: string;
  }[];
  edits: {
    user_id: string | null;
    project_id: string;
    type: string;
    occurred_at: string;
    size_of_change: number;
    // Null when the file is in a project they have left.
    file: { title: string | null } | null;
  }[];
  taskChanges: {
    actor_id: string | null;
    project_id: string;
    action: string;
    created_at: string;
    details: { title?: string };
  }[];
  // The points they gave, never the ones they got.
  ratings: { rater_id: string; project_id: string; points: number; created_at: string }[];
  comments: { user_id: string | null; project_id: string; body: string; created_at: string }[];
  // "This looks right", with everyone's share as it was on the screen.
  confirmations: { user_id: string; project_id: string; shares: Record<string, number>; confirmed_at: string }[];
  messages: { sender_id: string | null; project_id: string; task_id: string | null; body: string; sent_at: string }[];
  checkIns: { user_id: string; project_id: string; did: string; blockers: string | null; created_at: string }[];
  // The ones they got. Who sent them stays out.
  reminders: { to_id: string; project_id: string; type: string; status: string; created_at: string }[];
  uploads: { user_id: string; project_id: string; title: string; about: string; created_at: string }[];
  daysOff: { user_id: string; project_id: string; day: string; reason: string | null; confirmed_by: string | null }[];
  // Sessions they said they were in, or were named in.
  together: { tagged_by: string; tagged_user_id: string; project_id: string; section_ref: string; confirmed_at: string | null }[];
  classes: { teacher_id: string; name: string; created_at: string }[];
  statuses: {
    user_id: string;
    project_id: string;
    kind: "stuck" | "busy";
    note: string | null;
    until_day: string | null;
    set_at: string;
  }[];
  meetings: { created_by: string | null; project_id: string; topic: string; created_at: string }[];
  // free holds hours in school time, like "2027-02-21T16". meeting is null
  // when they have left the project.
  freeHours: { user_id: string; free: string[]; created_at: string; meeting: { project_id: string; topic: string } | null }[];
  // Browsers with notifications turned on.
  devices: { user_id: string; created_at: string }[];
};

export async function loadOwnRows(supabase: SupabaseClient, userId: string): Promise<OwnRows> {
  // For the tables where one column says whose row it is.
  const own = <Row>(table: string, columns: string, owner: string) =>
    readAll<Row>((from, to) =>
      supabase.from(table).select(columns).eq(owner, userId).order("created_at").order("id").range(from, to).returns<Row[]>(),
    );

  const [profile, memberships, tasks, files, edits, taskChanges, ratings, comments, confirmations, ...rest] = await Promise.all([
    supabase
      .from("profiles")
      .select("name, role, created_at")
      .eq("id", userId)
      .maybeSingle<NonNullable<OwnRows["profile"]>>(),
    readAll((from, to) =>
      supabase
        .from("members")
        .select("user_id, project_id, joined_at, project:projects(name, class_name, due_date, status, created_by)")
        .eq("user_id", userId)
        .order("created_at")
        .order("id")
        .range(from, to)
        .returns<OwnRows["memberships"]>(),
    ),
    readAll((from, to) =>
      supabase
        .from("tasks")
        .select("owner_id, project_id, title, description, size, status, due_date, created_at, completed_at")
        .eq("owner_id", userId)
        .order("created_at")
        .order("id")
        .range(from, to)
        .returns<OwnRows["tasks"]>(),
    ),
    readAll((from, to) =>
      supabase
        .from("linked_items")
        .select("linked_by, project_id, title, mime_type, external_id, linked_at")
        .eq("linked_by", userId)
        .order("linked_at")
        .order("id")
        .range(from, to)
        .returns<OwnRows["files"]>(),
    ),
    readAll((from, to) =>
      supabase
        .from("activity_events")
        .select("user_id, project_id, type, occurred_at, size_of_change, file:linked_items(title)")
        .eq("user_id", userId)
        .order("occurred_at")
        .order("id")
        .range(from, to)
        .returns<OwnRows["edits"]>(),
    ),
    readAll((from, to) =>
      supabase
        .from("audit_log")
        .select("actor_id, project_id, action, created_at, details")
        .eq("actor_id", userId)
        .order("id")
        .range(from, to)
        .returns<OwnRows["taskChanges"]>(),
    ),
    readAll((from, to) =>
      supabase
        .from("peer_ratings")
        .select("rater_id, project_id, points, created_at")
        .eq("rater_id", userId)
        .order("project_id")
        .order("ratee_id")
        .range(from, to)
        .returns<OwnRows["ratings"]>(),
    ),
    readAll((from, to) =>
      supabase
        .from("report_comments")
        .select("user_id, project_id, body, created_at")
        .eq("user_id", userId)
        .order("created_at")
        .order("id")
        .range(from, to)
        .returns<OwnRows["comments"]>(),
    ),
    readAll((from, to) =>
      supabase
        .from("report_confirmations")
        .select("user_id, project_id, shares, confirmed_at")
        .eq("user_id", userId)
        .order("project_id")
        .range(from, to)
        .returns<OwnRows["confirmations"]>(),
    ),
    readAll((from, to) =>
      supabase
        .from("messages")
        .select("sender_id, project_id, task_id, body, sent_at")
        .eq("sender_id", userId)
        .order("sent_at")
        .order("id")
        .range(from, to)
        .returns<OwnRows["messages"]>(),
    ),
    own<OwnRows["checkIns"][number]>("checkins", "user_id, project_id, did, blockers, created_at", "user_id"),
    own<OwnRows["reminders"][number]>("nudges", "to_id, project_id, type, status, created_at", "to_id"),
    own<OwnRows["uploads"][number]>("uploads", "user_id, project_id, title, about, created_at", "user_id"),
    own<OwnRows["daysOff"][number]>("excused_days", "user_id, project_id, day, reason, confirmed_by", "user_id"),
    readAll((from, to) =>
      supabase
        .from("together_tags")
        .select("tagged_by, tagged_user_id, project_id, section_ref, confirmed_at")
        .or(`tagged_by.eq.${userId},tagged_user_id.eq.${userId}`)
        .order("created_at")
        .order("id")
        .range(from, to)
        .returns<OwnRows["together"]>(),
    ),
    own<OwnRows["classes"][number]>("classes", "teacher_id, name, created_at", "teacher_id"),
    readAll((from, to) =>
      supabase
        .from("statuses")
        .select("user_id, project_id, kind, note, until_day, set_at")
        .eq("user_id", userId)
        .order("project_id")
        .range(from, to)
        .returns<OwnRows["statuses"]>(),
    ),
    own<OwnRows["meetings"][number]>("meetings", "created_by, project_id, topic, created_at", "created_by"),
    readAll((from, to) =>
      supabase
        .from("meeting_answers")
        .select("user_id, free, created_at, meeting:meetings(project_id, topic)")
        .eq("user_id", userId)
        .order("created_at")
        .order("meeting_id")
        .range(from, to)
        .returns<OwnRows["freeHours"]>(),
    ),
    own<OwnRows["devices"][number]>("push_devices", "user_id, created_at", "user_id"),
  ]);
  const [messages, checkIns, reminders, uploads, daysOff, together, classes, statuses, meetings, freeHours, devices] = rest;

  if (profile.error) throw new Error(`loadOwnRows: ${profile.error.message}`);
  return {
    profile: profile.data,
    memberships,
    tasks,
    files,
    edits,
    taskChanges,
    ratings,
    comments,
    confirmations,
    messages,
    checkIns,
    reminders,
    uploads,
    daysOff,
    together,
    classes,
    statuses,
    meetings,
    freeHours,
    devices,
  };
}

const PAGE_SIZE = 1000;

type Page<Row> = PromiseLike<{ data: Row[] | null; error: { message: string } | null }>;

// Supabase sends at most 1,000 rows at a time and doesn't say when it left some
// out, so this keeps asking until there is nothing more.
export async function readAll<Row>(readPage: (from: number, to: number) => Page<Row>): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const { data, error } = await readPage(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) throw new Error(`loadOwnRows: ${error.message}`);
    if (!data || data.length === 0) return rows;
    rows.push(...data);
  }
}
