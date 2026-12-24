import "server-only";
import { createSupabaseAdminClient } from "../supabase/admin";

// What the teacher's page needs to know besides the submission. Somebody who
// only has the link can't read any of it, so this uses the secret key. The
// caller must have checked the link.

export type TurnedInProject = {
  name: string;
  className: string | null;
  dueDate: string | null;
  // Made up, for people who try the site out.
  isDemo: boolean;
};

export async function findTurnedInProject(projectId: string): Promise<TurnedInProject | null> {
  const { data, error } = await createSupabaseAdminClient()
    .from("projects")
    .select("name, class_name, due_date, is_demo")
    .eq("id", projectId)
    .maybeSingle<{ name: string; class_name: string | null; due_date: string | null; is_demo: boolean }>();

  if (error) throw new Error(`Could not load the project of a teacher's link: ${error.message}`);
  return data && { name: data.name, className: data.class_name, dueDate: data.due_date, isDemo: data.is_demo };
}

export type Visitor = {
  id: string;
  // The address the account was made with. Nobody can change this one, unlike
  // the address in their session.
  schoolEmail: string;
  isDemo: boolean;
};

export async function findVisitor(userId: string): Promise<Visitor | null> {
  const { data, error } = await createSupabaseAdminClient()
    .from("profiles")
    .select("id, school_email, is_demo")
    .eq("id", userId)
    .maybeSingle<{ id: string; school_email: string; is_demo: boolean }>();

  if (error) throw new Error(`Could not look up who opened a teacher's link: ${error.message}`);
  return data && { id: data.id, schoolEmail: data.school_email, isDemo: data.is_demo };
}
