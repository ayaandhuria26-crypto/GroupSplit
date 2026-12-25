import "server-only";
import { readAll } from "../account/queries";
import { decodeContent } from "../snapshots/store";
import { createSupabaseAdminClient } from "../supabase/admin";
import type { SignalName } from "../scoring/types";
import type { SizeSource, TaskSize, TaskStatus } from "../tasks/queries";

// Everything the report of one project is worked out from. It includes the
// group's saved text, everyone's ratings and their email addresses, so this
// uses the secret key. The caller must have checked that the person asking is
// in the project, and may only pass on what they are allowed to see.

export type ReportRows = {
  project: {
    created_at: string;
    due_date: string | null;
    scoring_weights: Record<SignalName, number>;
    peer_rating_enabled: boolean;
  };
  // Oldest first, like everywhere else on the site.
  members: { user_id: string | null; joined_at: string | null; profile: { school_email: string } | null }[];
  tasks: {
    owner_id: string | null;
    size: TaskSize;
    size_source: SizeSource;
    status: TaskStatus;
    due_date: string | null;
    agreed_by: string[];
    completed_at: string | null;
  }[];
  files: { id: string; title: string | null; mime_type: string | null }[];
  // Oldest first.
  copies: { id: string; linked_item_id: string; taken_at: string; previous_check_at: string | null; text: string }[];
  edits: {
    linked_item_id: string;
    snapshot_id: string | null;
    user_id: string | null;
    external_editor_email: string | null;
    type: string;
    occurred_at: string;
  }[];
  gaps: { linked_item_id: string; gap_from: string; gap_to: string | null; reason: string }[];
  ratings: { rater_id: string; ratee_id: string; points: number }[];
  excused: { user_id: string; day: string }[];
  checkins: { user_id: string; created_at: string }[];
  comments: { sender_id: string | null; task_id: string | null; sent_at: string }[];
  nudges: { to_id: string; status: string }[];
  // Who said they worked on a file together on some day, once both agree.
  together: { linked_item_id: string; section_ref: string; tagged_by: string; tagged_user_id: string }[];
};

export async function loadReportRows(projectId: string): Promise<ReportRows> {
  const admin = createSupabaseAdminClient();

  // Every table has its own way to put rows in order, which reading in pages
  // needs. With the name of a column it only reads rows that have something there.
  const read = <Row>(table: string, columns: string, order: string[], filledIn?: string) =>
    readAll<Row>((from, to) => {
      const query = admin.from(table).select(columns).eq("project_id", projectId);
      if (filledIn) query.not(filledIn, "is", null);
      for (const column of order) query.order(column);
      return query.range(from, to).returns<Row[]>();
    });

  const savedCopies = read<Omit<ReportRows["copies"][number], "text"> & { content_gz: string }>(
    "snapshots",
    "id, linked_item_id, taken_at, previous_check_at, content_gz",
    ["taken_at", "id"],
  );

  const [project, members, tasks, files, copies, edits, gaps, ratings, excused, checkins, comments, nudges, together] = await Promise.all([
    loadProject(),
    read<ReportRows["members"][number]>("members", "user_id, joined_at, profile:profiles(school_email)", ["created_at", "id"]),
    read<ReportRows["tasks"][number]>("tasks", "owner_id, size, size_source, status, due_date, agreed_by, completed_at", ["created_at", "id"]),
    read<ReportRows["files"][number]>("linked_items", "id, title, mime_type", ["linked_at", "id"]),
    savedCopies,
    // Only after the copies. The other way around, a copy that is saved right
    // now would be here without the people who wrote it.
    savedCopies.then(() =>
      read<ReportRows["edits"][number]>(
        "activity_events",
        "linked_item_id, snapshot_id, user_id, external_editor_email, type, occurred_at",
        ["occurred_at", "id"],
      ),
    ),
    read<ReportRows["gaps"][number]>("tracking_gaps", "linked_item_id, gap_from, gap_to, reason", ["gap_from", "id"]),
    read<ReportRows["ratings"][number]>("peer_ratings", "rater_id, ratee_id, points", ["rater_id", "ratee_id"]),
    // A day off counts once the teacher has confirmed it.
    read<ReportRows["excused"][number]>("excused_days", "user_id, day", ["id"], "confirmed_by"),
    read<ReportRows["checkins"][number]>("checkins", "user_id, created_at", ["id"]),
    // Project chat is not scored, only comments on a task.
    read<ReportRows["comments"][number]>("messages", "sender_id, task_id, sent_at", ["id"], "task_id"),
    read<ReportRows["nudges"][number]>("nudges", "to_id, status", ["id"]),
    read<ReportRows["together"][number]>("together_tags", "linked_item_id, section_ref, tagged_by, tagged_user_id", ["id"], "confirmed_at"),
  ]);

  return {
    project,
    members,
    tasks,
    files,
    copies: copies.map(({ content_gz, ...copy }) => ({ ...copy, text: decodeContent(content_gz) })),
    edits,
    gaps,
    ratings,
    excused,
    checkins,
    comments,
    nudges,
    together,
  };

  async function loadProject(): Promise<ReportRows["project"]> {
    const { data, error } = await admin
      .from("projects")
      .select("created_at, due_date, scoring_weights, peer_rating_enabled")
      .eq("id", projectId)
      .single<ReportRows["project"]>();
    if (error) throw new Error(`loadReportRows: ${error.message}`);
    return data;
  }
}

// See project_fingerprint in supabase/migrations.
export async function loadFingerprint(projectId: string): Promise<string> {
  const { data, error } = await createSupabaseAdminClient().rpc("project_fingerprint", { p_project_id: projectId });
  if (error) throw new Error(`loadFingerprint: ${error.message}`);
  return data as string;
}
