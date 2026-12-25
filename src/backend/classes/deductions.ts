import "server-only";
import { createSupabaseAdminClient } from "../supabase/admin";

// The deductions a teacher decided to use. The amount comes from the report,
// never from a form, so only the server writes them. The caller must have
// checked who is asking.

export type AppliedDeduction = { userId: string; percent: number; appliedAt: string };

// Only those decided after this moment: when a group takes its project back and
// turns it in again, the teacher decides again.
export async function listAppliedDeductions(projectId: string, turnedInAt: string): Promise<AppliedDeduction[]> {
  const { data, error } = await createSupabaseAdminClient()
    .from("suggested_deductions")
    .select("user_id, amount, applied_at")
    .eq("project_id", projectId)
    .gte("applied_at", turnedInAt)
    .returns<{ user_id: string; amount: number; applied_at: string }[]>();
  if (error) throw new Error(`listAppliedDeductions: ${error.message}`);
  return (data ?? []).map((row) => ({ userId: row.user_id, percent: Number(row.amount), appliedAt: row.applied_at }));
}

export async function applyDeduction(input: {
  projectId: string;
  userId: string;
  percent: number;
  teacherId: string;
}): Promise<void> {
  const { error } = await createSupabaseAdminClient()
    .from("suggested_deductions")
    .upsert(
      {
        project_id: input.projectId,
        user_id: input.userId,
        amount: input.percent,
        applied_by: input.teacherId,
        applied_at: new Date().toISOString(),
      },
      { onConflict: "project_id,user_id" },
    );
  if (error) throw new Error(`applyDeduction: ${error.message}`);
}

export async function undoDeduction(projectId: string, userId: string): Promise<void> {
  const { error } = await createSupabaseAdminClient()
    .from("suggested_deductions")
    .delete()
    .eq("project_id", projectId)
    .eq("user_id", userId);
  if (error) throw new Error(`undoDeduction: ${error.message}`);
}
