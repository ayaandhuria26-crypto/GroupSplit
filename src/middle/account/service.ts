import "server-only";
import { listProjectPeople, loadOwnRows, type ProjectPeople } from "@/backend/account/queries";
import { findProfileName } from "@/backend/projects/queries";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { requireUser, type SessionUser } from "@/middle/auth/session";
import { getDriveStatus, type DriveStatus } from "@/middle/google/driveConnection";
import { soloProjects } from "./deletion";
import { buildMyData, type MyData } from "./myData";

export type Account = {
  name: string;
  email: string;
  // Null when it couldn't be checked; the rest of the page still works.
  drive: DriveStatus | null;
};

export async function loadAccount(): Promise<Account> {
  const user = await requireUser("/settings");
  const supabase = await createSupabaseServerClient();

  const [name, drive] = await Promise.all([
    findProfileName(supabase, user.id),
    getDriveStatus(user.id).catch(() => null),
  ]);
  return { name: name ?? "", email: user.email, drive };
}

export async function loadMyData(user: SessionUser): Promise<MyData> {
  const supabase = await createSupabaseServerClient();
  const [rows, drive] = await Promise.all([loadOwnRows(supabase, user.id), getDriveStatus(user.id)]);
  return buildMyData({ user, rows, drive, now: new Date() });
}

// The projects that would be deleted together with this account.
export async function loadSoloProjects(user: SessionUser): Promise<ProjectPeople[]> {
  const supabase = await createSupabaseServerClient();
  return soloProjects(await listProjectPeople(supabase), user.id);
}
