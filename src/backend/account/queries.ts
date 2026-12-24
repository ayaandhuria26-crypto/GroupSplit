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
};

export async function loadOwnRows(supabase: SupabaseClient, userId: string): Promise<OwnRows> {
  const [profile, memberships, tasks, files, edits, taskChanges, ratings, comments, confirmations] = await Promise.all([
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
  ]);

  if (profile.error) throw new Error(`loadOwnRows: ${profile.error.message}`);
  return { profile: profile.data, memberships, tasks, files, edits, taskChanges, ratings, comments, confirmations };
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
