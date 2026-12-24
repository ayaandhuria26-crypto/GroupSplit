import "server-only";
import { insertLinkedFile } from "../files/queries";
import { createSupabaseAdminClient } from "../supabase/admin";
import type { TaskSize } from "../tasks/queries";

// The scripted projects of Experiment 1. This uses the secret key: the caller
// must have checked that only test accounts are in the project.

export type TestPerson = { id: string; email: string; driveConnected: boolean };

export type ScriptedProject = {
  id: string;
  name: string;
  dueDate: string;
  // In the order they joined. The first one started the project and linked the Doc.
  memberIds: string[];
  tasks: { id: string; title: string; size: TaskSize; ownerId: string; dueDate: string }[];
  doc: { id: string; title: string };
};

const GOOGLE_DOC = "application/vnd.google-apps.document";

// Only the accounts that have signed in to the site before.
export async function findPeople(emails: string[]): Promise<TestPerson[]> {
  const { data, error } = await createSupabaseAdminClient()
    .from("profiles")
    .select("id, school_email, connector_accounts(provider)")
    .in("school_email", emails)
    .returns<{ id: string; school_email: string; connector_accounts: { provider: string }[] }[]>();
  if (error) throw new Error(`findPeople: ${error.message}`);

  return data.map((row) => ({
    id: row.id,
    email: row.school_email,
    driveConnected: row.connector_accounts.some(({ provider }) => provider === "google"),
  }));
}

// Empty when there is no such project. Null stands for somebody without an account.
export async function listMemberEmails(projectId: string): Promise<(string | null)[]> {
  const { data, error } = await createSupabaseAdminClient()
    .from("members")
    .select("profile:profiles(school_email)")
    .eq("project_id", projectId)
    .returns<{ profile: { school_email: string } | null }[]>();
  if (error) throw new Error(`listMemberEmails: ${error.message}`);
  return data.map(({ profile }) => profile?.school_email ?? null);
}

// The Doc is linked last, so a project with a linked file has everything else too.
export async function isComplete(projectId: string): Promise<boolean> {
  const { count, error } = await createSupabaseAdminClient()
    .from("linked_items")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId);
  if (error) throw new Error(`isComplete: ${error.message}`);
  return count !== null && count > 0;
}

// Takes out what is left of a project when the site crashed while making it.
export async function removeUnfinished(projectId: string, starterId: string): Promise<void> {
  const { error } = await createSupabaseAdminClient()
    .from("projects")
    .delete()
    .eq("id", projectId)
    .eq("created_by", starterId);
  if (error) throw new Error(`removeUnfinished: ${error.message}`);
}

// All of it or nothing: when a step fails, the project is taken out again.
export async function writeProject(project: ScriptedProject): Promise<void> {
  const admin = createSupabaseAdminClient();
  const [starter] = project.memberIds;

  const { error } = await admin
    .from("projects")
    .insert({ id: project.id, name: project.name, due_date: project.dueDate, created_by: starter });
  if (error) throw new Error(`writeProject: ${error.message}`);

  try {
    await writeMembers(project);
    await writeTasks(project);
    await insertLinkedFile(admin, {
      projectId: project.id,
      externalId: project.doc.id,
      title: project.doc.title,
      mimeType: GOOGLE_DOC,
      linkedBy: starter,
    });
  } catch (problem) {
    await admin.from("projects").delete().eq("id", project.id);
    throw problem;
  }
}

async function writeMembers({ id, memberIds }: ScriptedProject): Promise<void> {
  const now = Date.now();
  const rows = memberIds.map((user_id, index) => {
    // The site lists members by when they came, so everybody comes a moment later.
    const joined = new Date(now + index).toISOString();
    return { project_id: id, user_id, role: index === 0 ? "creator" : "member", joined_at: joined, created_at: joined };
  });
  const { error } = await createSupabaseAdminClient().from("members").insert(rows);
  if (error) throw new Error(`writeMembers: ${error.message}`);
}

async function writeTasks({ id, memberIds, tasks }: ScriptedProject): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("tasks").insert(
    tasks.map((task) => ({
      id: task.id,
      project_id: id,
      title: task.title,
      size: task.size,
      size_source: "group_agreed",
      owner_id: task.ownerId,
      due_date: task.dueDate,
    })),
  );
  if (error) throw new Error(`writeTasks: ${error.message}`);

  // The database starts every new task without agreement, so that takes a second
  // step. Only tasks that everybody agreed to count in the score.
  const { error: agreeing } = await admin.from("tasks").update({ agreed_by: memberIds }).eq("project_id", id);
  if (agreeing) throw new Error(`writeTasks: ${agreeing.message}`);
}

export type TaskUpdate = { id: string; dueDate: string; done: boolean };

// The database writes down the moment a task becomes done, and keeps it when
// the same task comes again.
export async function updateProject(projectId: string, dueDate: string, tasks: TaskUpdate[]): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("projects").update({ due_date: dueDate }).eq("id", projectId);
  if (error) throw new Error(`updateProject: ${error.message}`);

  for (const task of tasks) {
    const { error } = await admin
      .from("tasks")
      .update({ due_date: task.dueDate, ...(task.done && { status: "done" }) })
      .eq("project_id", projectId)
      .eq("id", task.id);
    if (error) throw new Error(`updateProject: ${error.message}`);
  }
}
