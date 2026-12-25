import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TaskSize } from "@/backend/tasks/queries";

// Every function takes the caller's client, so row-level security decides
// what each person can read. Nothing here uses the admin client.

export type ProjectStatus = "active" | "submitted" | "archived";
export type MemberRole = "creator" | "member";
export type TaskStatus = "todo" | "doing" | "done";

// The task fields the dashboard and project home need for counts and the
// "your next tasks" list. The full task board lives in the tasks feature.
export type TaskOverview = {
  id: string;
  title: string;
  status: TaskStatus;
  ownerId: string | null;
  dueDate: string | null;
  agreedBy: string[];
};

export type ProjectSummary = {
  id: string;
  name: string;
  className: string | null;
  dueDate: string | null;
  status: ProjectStatus;
  // Joined members only, oldest first. Their place in this list decides their colour.
  members: { userId: string; name: string }[];
  tasks: TaskOverview[];
};

export type ProjectMember = {
  id: string;
  userId: string | null;
  name: string | null;
  role: MemberRole;
  joinedAt: string | null;
};

export type ProjectTask = TaskOverview & { size: TaskSize };

export type ProjectFile = {
  id: string;
  externalId: string;
  title: string | null;
  mimeType: string | null;
};

export type ProjectDetail = {
  id: string;
  name: string;
  className: string | null;
  dueDate: string | null;
  status: ProjectStatus;
  inviteCode: string;
  createdBy: string | null;
  createdAt: string;
  // Members and tasks come oldest first, files newest first.
  members: ProjectMember[];
  tasks: ProjectTask[];
  files: ProjectFile[];
};

// Carries the Postgres error code so the middle layer can choose a friendly message.
export class ProjectQueryError extends Error {
  readonly code: string | undefined;

  constructor(message: string, code?: string) {
    super(message);
    this.name = "ProjectQueryError";
    this.code = code;
  }
}

type PostgrestLikeError = { message: string; code?: string };

function fail(context: string, error: PostgrestLikeError): never {
  throw new ProjectQueryError(`${context}: ${error.message}`, error.code);
}

type TaskRow = {
  id: string;
  title: string;
  status: TaskStatus;
  owner_id: string | null;
  due_date: string | null;
  agreed_by: string[] | null;
};

const TASK_COLUMNS = "tasks(id, title, status, owner_id, due_date, agreed_by)";

function toTaskOverview(row: TaskRow): TaskOverview {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    ownerId: row.owner_id,
    dueDate: row.due_date,
    agreedBy: row.agreed_by ?? [],
  };
}

type SummaryRow = {
  id: string;
  name: string;
  class_name: string | null;
  due_date: string | null;
  status: ProjectStatus;
  members: { user_id: string | null; joined_at: string | null; created_at: string; profile: { name: string } | null }[];
  tasks: TaskRow[];
};

export async function listVisibleProjects(supabase: SupabaseClient): Promise<ProjectSummary[]> {
  const { data, error } = await supabase
    .from("projects")
    .select(
      "id, name, class_name, due_date, status, " +
        `members(user_id, joined_at, created_at, profile:profiles(name)), ${TASK_COLUMNS}`,
    )
    .order("created_at", { ascending: false })
    .returns<SummaryRow[]>();

  if (error) fail("listVisibleProjects", error);

  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    className: row.class_name,
    dueDate: row.due_date,
    status: row.status,
    members: row.members
      .filter((member) => member.user_id !== null && member.joined_at !== null)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((member) => ({ userId: member.user_id as string, name: member.profile?.name ?? "Unknown member" })),
    tasks: row.tasks.map(toTaskOverview),
  }));
}

export async function findProfileName(supabase: SupabaseClient, userId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("name")
    .eq("id", userId)
    .maybeSingle<{ name: string }>();

  if (error) fail("findProfileName", error);
  return data?.name ?? null;
}

type DetailRow = {
  id: string;
  name: string;
  class_name: string | null;
  due_date: string | null;
  status: ProjectStatus;
  invite_code: string;
  created_by: string | null;
  created_at: string;
  members: {
    id: string;
    user_id: string | null;
    role: MemberRole;
    joined_at: string | null;
    created_at: string;
    profile: { name: string } | null;
  }[];
  tasks: (TaskRow & { size: TaskSize; created_at: string })[];
  linked_items: { id: string; external_id: string; title: string | null; mime_type: string | null; linked_at: string }[];
};

export async function findProject(supabase: SupabaseClient, projectId: string): Promise<ProjectDetail | null> {
  const { data, error } = await supabase
    .from("projects")
    .select(
      "id, name, class_name, due_date, status, invite_code, created_by, created_at, " +
        "members(id, user_id, role, joined_at, created_at, profile:profiles(name)), " +
        "tasks(id, title, status, size, owner_id, due_date, agreed_by, created_at), " +
        "linked_items(id, external_id, title, mime_type, linked_at)",
    )
    .eq("id", projectId)
    .maybeSingle<DetailRow>();

  if (error) fail("findProject", error);
  if (!data) return null;

  const members = [...data.members]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map<ProjectMember>((member) => ({
      id: member.id,
      userId: member.user_id,
      name: member.profile?.name ?? null,
      role: member.role,
      joinedAt: member.joined_at,
    }));

  return {
    id: data.id,
    name: data.name,
    className: data.class_name,
    dueDate: data.due_date,
    status: data.status,
    inviteCode: data.invite_code,
    createdBy: data.created_by,
    createdAt: data.created_at,
    members,
    tasks: [...data.tasks]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((task) => ({ ...toTaskOverview(task), size: task.size })),
    files: [...data.linked_items]
      .sort((a, b) => b.linked_at.localeCompare(a.linked_at))
      .map((file) => ({ id: file.id, externalId: file.external_id, title: file.title, mimeType: file.mime_type })),
  };
}

export async function createProject(
  supabase: SupabaseClient,
  input: { name: string; className: string | null; dueDate: string | null },
): Promise<string> {
  const { data, error } = await supabase
    .rpc("create_project", {
      p_name: input.name,
      p_class_name: input.className,
      p_due_date: input.dueDate,
    })
    .single<{ id: string }>();

  if (error) fail("createProject", error);
  if (!data) throw new ProjectQueryError("createProject: no row returned");
  return data.id;
}

// Returns the project id. Joining a project you're already in is a no-op.
export async function joinProjectByCode(supabase: SupabaseClient, inviteCode: string): Promise<string> {
  const { data, error } = await supabase.rpc("join_project", { p_invite_code: inviteCode });

  if (error) fail("joinProjectByCode", error);
  if (typeof data !== "string") throw new ProjectQueryError("joinProjectByCode: no project id returned");
  return data;
}
