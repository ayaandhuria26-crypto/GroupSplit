import "server-only";
import { createSupabaseAdminClient } from "../supabase/admin";
import type { StoredReport } from "./types";

// The last report of an open project. Nobody can read this table directly.

export async function loadSavedReport(projectId: string): Promise<{ fingerprint: string; report: StoredReport } | null> {
  const { data, error } = await createSupabaseAdminClient()
    .from("reports")
    .select("fingerprint, report")
    .eq("project_id", projectId)
    .maybeSingle<{ fingerprint: string; report: StoredReport }>();
  if (error) throw new Error(`loadSavedReport: ${error.message}`);
  return data;
}

export async function saveReport(projectId: string, fingerprint: string, report: StoredReport): Promise<void> {
  const { error } = await createSupabaseAdminClient()
    .from("reports")
    .upsert({ project_id: projectId, fingerprint, report, made_at: report.madeAt });
  if (error) throw new Error(`saveReport: ${error.message}`);
}
