import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ProjectQueryError } from "../projects/queries";

// Every function takes the caller's client, so the database decides who may
// read and change meetings.

export type MeetingQuestion = { topic: string; firstDay: string; days: number; firstHour: number; lastHour: number };

export type Meeting = MeetingQuestion & {
  id: string;
  createdBy: string | null;
  // The hour the group meets, like "2027-02-21T16" in school time.
  picked: string | null;
  // Only of the people who answered. An empty list means "none of these".
  answers: { userId: string; free: string[] }[];
};

type MeetingRow = {
  id: string;
  created_by: string | null;
  topic: string;
  first_day: string;
  days: number;
  first_hour: number;
  last_hour: number;
  picked: string | null;
  answers: { user_id: string; free: string[] }[];
};

function fail(context: string, error: { message: string; code?: string }): never {
  throw new ProjectQueryError(`${context}: ${error.message}`, error.code);
}

// Newest first.
export async function listMeetings(supabase: SupabaseClient, projectId: string): Promise<Meeting[]> {
  const { data, error } = await supabase
    .from("meetings")
    .select("id, created_by, topic, first_day, days, first_hour, last_hour, picked, answers:meeting_answers(user_id, free)")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(50)
    .returns<MeetingRow[]>();
  if (error) fail("listMeetings", error);
  return (data ?? []).map((row) => ({
    id: row.id,
    createdBy: row.created_by,
    topic: row.topic,
    firstDay: row.first_day,
    days: row.days,
    firstHour: row.first_hour,
    lastHour: row.last_hour,
    picked: row.picked,
    answers: row.answers.map(({ user_id, free }) => ({ userId: user_id, free })),
  }));
}

export async function addMeeting(
  supabase: SupabaseClient,
  projectId: string,
  userId: string,
  question: MeetingQuestion,
): Promise<void> {
  const { error } = await supabase.from("meetings").insert({
    project_id: projectId,
    created_by: userId,
    topic: question.topic,
    first_day: question.firstDay,
    days: question.days,
    first_hour: question.firstHour,
    last_hour: question.lastHour,
  });
  if (error) fail("addMeeting", error);
}

export async function saveFreeHours(supabase: SupabaseClient, meetingId: string, userId: string, free: string[]): Promise<void> {
  const { error } = await supabase.from("meeting_answers").upsert({ meeting_id: meetingId, user_id: userId, free });
  if (error) fail("saveFreeHours", error);
}

// False when somebody else was faster: an hour that is set stays set.
export async function pickHour(supabase: SupabaseClient, projectId: string, meetingId: string, hour: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("meetings")
    .update({ picked: hour })
    .eq("project_id", projectId)
    .eq("id", meetingId)
    .is("picked", null)
    .select("id");
  if (error) fail("pickHour", error);
  return data.length > 0;
}

export async function removeMeeting(supabase: SupabaseClient, projectId: string, meetingId: string): Promise<void> {
  const { error } = await supabase.from("meetings").delete().eq("project_id", projectId).eq("id", meetingId);
  if (error) fail("removeMeeting", error);
}
