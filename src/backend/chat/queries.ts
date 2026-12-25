import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ProjectQueryError } from "../projects/queries";

// Every function takes the caller's client, so the database decides which
// messages each person may read, write and delete.

export type Message = {
  id: string;
  // Null for the chat of the whole group.
  taskId: string | null;
  // Null when that person deleted their account.
  senderId: string | null;
  body: string;
  sentAt: string;
  seenBy: string[];
};

type MessageRow = {
  id: string;
  task_id: string | null;
  sender_id: string | null;
  body: string;
  sent_at: string;
  seen_by: string[];
};

const COLUMNS = "id, task_id, sender_id, body, sent_at, seen_by";

function toMessage(row: MessageRow): Message {
  return {
    id: row.id,
    taskId: row.task_id,
    senderId: row.sender_id,
    body: row.body,
    sentAt: row.sent_at,
    seenBy: row.seen_by,
  };
}

function fail(context: string, error: { message: string; code?: string }): never {
  throw new ProjectQueryError(`${context}: ${error.message}`, error.code);
}

// The newest messages of one conversation, oldest first.
export async function listMessages(
  supabase: SupabaseClient,
  projectId: string,
  taskId: string | null,
  limit: number,
): Promise<Message[]> {
  const conversation = supabase.from("messages").select(COLUMNS).eq("project_id", projectId);
  const { data, error } = await (taskId ? conversation.eq("task_id", taskId) : conversation.is("task_id", null))
    .order("sent_at", { ascending: false })
    .order("id")
    .limit(limit)
    .returns<MessageRow[]>();

  if (error) fail("listMessages", error);
  return (data ?? []).map(toMessage).reverse();
}

// How many comments each task has, by task id.
export async function countComments(supabase: SupabaseClient, projectId: string): Promise<Map<string, number>> {
  const { data, error } = await supabase
    .from("messages")
    .select("task_id")
    .eq("project_id", projectId)
    .not("task_id", "is", null)
    .returns<{ task_id: string }[]>();

  if (error) fail("countComments", error);
  const counts = new Map<string, number>();
  for (const { task_id } of data ?? []) counts.set(task_id, (counts.get(task_id) ?? 0) + 1);
  return counts;
}

// When each person last wrote something, by their id. Reads the newest messages only.
export async function lastMessageTimes(supabase: SupabaseClient, projectId: string): Promise<Map<string, string>> {
  const { data, error } = await supabase
    .from("messages")
    .select("sender_id, sent_at")
    .eq("project_id", projectId)
    .order("sent_at", { ascending: false })
    .limit(500)
    .returns<{ sender_id: string | null; sent_at: string }[]>();

  if (error) fail("lastMessageTimes", error);
  const times = new Map<string, string>();
  for (const { sender_id, sent_at } of data ?? []) {
    if (sender_id && !times.has(sender_id)) times.set(sender_id, sent_at);
  }
  return times;
}

const MOST_UNREAD = 200;

// What others wrote and this person hasn't opened yet, newest first.
export async function listUnread(supabase: SupabaseClient, projectId: string, userId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from("messages")
    .select(COLUMNS)
    .eq("project_id", projectId)
    .neq("sender_id", userId)
    .not("seen_by", "cs", `{${userId}}`)
    .order("sent_at", { ascending: false })
    .limit(MOST_UNREAD)
    .returns<MessageRow[]>();

  if (error) fail("listUnread", error);
  return (data ?? []).map(toMessage);
}

// The browser can choose the id. Sending the same message again then fails with
// the error code 23505 instead of writing it twice.
export async function addMessage(
  supabase: SupabaseClient,
  message: { id?: string; projectId: string; taskId: string | null; senderId: string; body: string },
): Promise<void> {
  const { error } = await supabase.from("messages").insert({
    id: message.id,
    project_id: message.projectId,
    task_id: message.taskId,
    sender_id: message.senderId,
    body: message.body,
  });
  if (error) fail("addMessage", error);
}

// Only one's own, and only while the project is open.
export async function deleteMessage(supabase: SupabaseClient, projectId: string, messageId: string): Promise<void> {
  const { error } = await supabase.from("messages").delete().eq("project_id", projectId).eq("id", messageId);
  if (error) fail("deleteMessage", error);
}

// Everything in the same conversation, up to and including this message.
export async function markSeen(supabase: SupabaseClient, newestId: string): Promise<void> {
  const { error } = await supabase.rpc("mark_messages_seen", { p_newest: newestId });
  if (error) fail("markSeen", error);
}
