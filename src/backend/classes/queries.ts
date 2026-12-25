import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SignalName } from "../scoring/types";
import { ProjectQueryError, type ProjectStatus } from "../projects/queries";
import { createSupabaseAdminClient } from "../supabase/admin";

// Classes and the projects in them. Row-level security only gives a class to
// its teacher, and its name to the groups in it.

export type Weights = Record<SignalName, number>;

export type SchoolClass = {
  id: string;
  name: string;
  // Groups type this to add their project.
  code: string;
  // Null for the usual ones.
  weights: Weights | null;
};

type ClassRow = { id: string; name: string; code: string; scoring_settings: { weights?: Weights } };

function fail(context: string, error: { message: string; code?: string }): never {
  throw new ProjectQueryError(`${context}: ${error.message}`, error.code);
}

function toClass({ id, name, code, scoring_settings }: ClassRow): SchoolClass {
  return { id, name, code, weights: scoring_settings.weights ?? null };
}

const COLUMNS = "id, name, code, scoring_settings";

export async function listClasses(
  supabase: SupabaseClient,
  teacherId: string,
): Promise<(SchoolClass & { projectCount: number })[]> {
  const { data, error } = await supabase
    .from("classes")
    .select(`${COLUMNS}, projects(id)`)
    .eq("teacher_id", teacherId)
    .order("created_at")
    .returns<(ClassRow & { projects: { id: string }[] })[]>();
  if (error) fail("listClasses", error);
  return (data ?? []).map((row) => ({ ...toClass(row), projectCount: row.projects.length }));
}

// Null when there is no such class, or when somebody else teaches it.
export async function findClass(supabase: SupabaseClient, teacherId: string, classId: string): Promise<SchoolClass | null> {
  const { data, error } = await supabase
    .from("classes")
    .select(COLUMNS)
    .eq("id", classId)
    .eq("teacher_id", teacherId)
    .maybeSingle<ClassRow>();
  if (error) fail("findClass", error);
  return data && toClass(data);
}

export async function createClass(supabase: SupabaseClient, name: string): Promise<string> {
  const { data, error } = await supabase.rpc("create_class", { p_name: name });
  if (error) fail("createClass", error);
  return data as string;
}

export async function saveClass(
  supabase: SupabaseClient,
  classId: string,
  { name, weights }: { name: string; weights: Weights },
): Promise<void> {
  const { error } = await supabase.from("classes").update({ name, scoring_settings: { weights } }).eq("id", classId);
  if (error) fail("saveClass", error);
}

// Its projects stay with their groups.
export async function deleteClass(supabase: SupabaseClient, classId: string): Promise<void> {
  const { error } = await supabase.from("classes").delete().eq("id", classId);
  if (error) fail("deleteClass", error);
}

export async function joinClass(supabase: SupabaseClient, projectId: string, code: string): Promise<void> {
  const { error } = await supabase.rpc("join_class", { p_project_id: projectId, p_code: code });
  if (error) fail("joinClass", error);
}

export async function leaveClass(supabase: SupabaseClient, projectId: string): Promise<void> {
  const { error } = await supabase.rpc("leave_class", { p_project_id: projectId });
  if (error) fail("leaveClass", error);
}

export type ProjectClass = { id: string; name: string; teacherId: string; teacherName: string };

// The class a project is in, for its group and its teacher.
export async function findProjectClass(supabase: SupabaseClient, projectId: string): Promise<ProjectClass | null> {
  const { data, error } = await supabase
    .from("projects")
    .select("class:classes(id, name, teacher_id, teacher:profiles(name))")
    .eq("id", projectId)
    .maybeSingle<{ class: { id: string; name: string; teacher_id: string; teacher: { name: string } | null } | null }>();
  if (error) fail("findProjectClass", error);
  const found = data?.class;
  return found
    ? { id: found.id, name: found.name, teacherId: found.teacher_id, teacherName: found.teacher?.name ?? "Your teacher" }
    : null;
}

export type ClassProject = {
  id: string;
  name: string;
  dueDate: string | null;
  status: ProjectStatus;
  // Oldest first, like everywhere else.
  members: { userId: string; name: string }[];
  tasks: { isDone: boolean }[];
  // Days off that the teacher hasn't confirmed yet.
  daysOffWaiting: number;
};

// Uses the secret key, because a teacher sees how many tasks there are and not
// the tasks themselves. The caller must have checked that it's their class.
export async function listClassProjects(classId: string): Promise<ClassProject[]> {
  const { data, error } = await createSupabaseAdminClient()
    .from("projects")
    .select(
      "id, name, due_date, status, members(user_id, joined_at, created_at, profile:profiles(name)), " +
        "tasks(status), excused_days(confirmed_by)",
    )
    .eq("class_id", classId)
    .order("name")
    .returns<
      {
        id: string;
        name: string;
        due_date: string | null;
        status: ProjectStatus;
        members: { user_id: string | null; joined_at: string | null; created_at: string; profile: { name: string } | null }[];
        tasks: { status: string }[];
        excused_days: { confirmed_by: string | null }[];
      }[]
    >();
  if (error) fail("listClassProjects", error);

  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    dueDate: row.due_date,
    status: row.status,
    members: row.members
      .filter((member) => member.user_id !== null && member.joined_at !== null)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((member) => ({ userId: member.user_id as string, name: member.profile?.name ?? "Unknown member" })),
    tasks: row.tasks.map((task) => ({ isDone: task.status === "done" })),
    daysOffWaiting: row.excused_days.filter((day) => day.confirmed_by === null).length,
  }));
}

export type TurnedIn = { projectId: string; submittedAt: string; flags: number };

// When these projects were turned in and how many flags their reports have. A
// report can only be read with the secret key, so the caller must have checked
// that it's their teacher who is asking.
export async function listTurnedIn(projectIds: string[]): Promise<TurnedIn[]> {
  if (projectIds.length === 0) return [];
  const { data, error } = await createSupabaseAdminClient()
    .from("submissions")
    .select("project_id, submitted_at, flags:report->flags")
    .in("project_id", projectIds)
    .is("taken_back_at", null)
    .returns<{ project_id: string; submitted_at: string; flags: unknown[] | null }[]>();
  if (error) fail("listTurnedIn", error);
  return (data ?? []).map((row) => ({
    projectId: row.project_id,
    submittedAt: row.submitted_at,
    flags: row.flags?.length ?? 0,
  }));
}
