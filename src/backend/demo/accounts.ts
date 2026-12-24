import "server-only";
import { createSupabaseAdminClient } from "../supabase/admin";
import { createSupabaseServerClient } from "../supabase/server";

// The accounts of developer mode. They are the only ones that exist without
// Google, and every login makes new ones. Everything here except signing in
// uses the secret key, so the caller must have checked the demo password first
// (or be the job that cleans up).

export type NewDemoAccount = {
  email: string;
  name: string;
  // Nobody can sign in as somebody without one.
  password?: string;
};

// Writes down one more try and returns how many there were in the last 15
// minutes, for everyone together.
export async function countDemoTry(): Promise<number> {
  const { data, error } = await createSupabaseAdminClient().rpc("count_demo_try");
  if (error) throw new Error(`countDemoTry: ${error.message}`);
  return data as number;
}

export async function countDemoAccounts(): Promise<number> {
  const { count, error } = await createSupabaseAdminClient()
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("is_demo", true);
  if (error || count === null) throw new Error(`countDemoAccounts: ${error?.message ?? "no answer"}`);
  return count;
}

// Returns the ids of the new accounts, in the same order.
export async function createDemoAccounts(accounts: NewDemoAccount[]): Promise<string[]> {
  const admin = createSupabaseAdminClient();
  const emails = accounts.map(({ email }) => email);

  // The database refuses an account without Google unless its address is on this list.
  const added = await admin.from("demo_accounts").insert(emails.map((email) => ({ email })));
  if (added.error) throw new Error(`createDemoAccounts: ${added.error.message}`);

  // Waits for all four, also when one fails. The caller can only undo what is finished.
  const results = await Promise.allSettled(accounts.map(createDemoAccount));

  // An address that stays on the list could be used once more, without the demo password.
  const removed = await admin.from("demo_accounts").delete().in("email", emails);
  if (removed.error) throw new Error(`createDemoAccounts: ${removed.error.message}`);

  return results.map((result) => {
    if (result.status === "rejected") throw result.reason;
    return result.value;
  });
}

async function createDemoAccount({ email, name, password }: NewDemoAccount): Promise<string> {
  const { data, error } = await createSupabaseAdminClient().auth.admin.createUser({
    email,
    password,
    // These addresses can't receive anything, so no email may be sent.
    email_confirm: true,
    user_metadata: { full_name: name },
  });
  if (error) throw new Error(`createDemoAccount: ${error.message}`);
  return data.user.id;
}

// Starts a normal session, with the same cookies as after signing in with Google.
export async function signInToDemo(email: string, password: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`signInToDemo: ${error.message}`);
}

export async function findDemoAccounts(emails: string[]): Promise<string[]> {
  const { data, error } = await createSupabaseAdminClient()
    .from("profiles")
    .select("id")
    .eq("is_demo", true)
    .in("school_email", emails)
    .returns<{ id: string }[]>();
  if (error) throw new Error(`findDemoAccounts: ${error.message}`);
  return (data ?? []).map((row) => row.id);
}

// Oldest first.
export async function listOldDemoAccounts(madeBefore: Date, limit: number): Promise<string[]> {
  const { data, error } = await createSupabaseAdminClient()
    .from("profiles")
    .select("id")
    .eq("is_demo", true)
    .lt("created_at", madeBefore.toISOString())
    .order("created_at")
    .limit(limit)
    .returns<{ id: string }[]>();
  if (error) throw new Error(`listOldDemoAccounts: ${error.message}`);
  return (data ?? []).map((row) => row.id);
}

// Addresses are only still on the list when the server stopped in the middle of
// a login. They start with the day they were made, so older ones sort first.
export async function forgetAddressesBefore(address: string): Promise<void> {
  const { error } = await createSupabaseAdminClient().from("demo_accounts").delete().lt("email", address);
  if (error) throw new Error(`forgetAddressesBefore: ${error.message}`);
}
