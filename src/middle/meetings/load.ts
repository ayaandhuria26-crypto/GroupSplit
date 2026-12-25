import "server-only";
import { listMeetings, type Meeting } from "@/backend/meetings/queries";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { findTaskProject, type TaskProject } from "@/backend/tasks/queries";
import { requireUser } from "@/middle/auth/session";
import { addDays } from "@/middle/projects/addDays";
import { schoolDay } from "@/middle/projects/schoolDay";
import { isUuid } from "@/middle/projects/validation";
import { calendarFile } from "./calendarFile";
import { bestHours, openHours, type BestHour } from "./hours";
import { currentMeetings, meetPath, type OpenMeeting, type PlannedMeeting } from "./view";

export type MeetPageData = {
  project: TaskProject;
  viewerId: string;
  planned: PlannedMeeting[];
  open: (OpenMeeting & { hours: string[]; best: BestHour[] }) | null;
  tomorrow: string;
};

async function loadMeetings(projectId: string) {
  const user = await requireUser(meetPath(projectId));
  if (!isUuid(projectId)) return null;

  const supabase = await createSupabaseServerClient();
  const [project, meetings] = await Promise.all([findTaskProject(supabase, projectId), listMeetings(supabase, projectId)]);
  if (!project?.members.some(({ userId }) => userId === user.id)) return null;
  return { project, meetings, viewerId: user.id };
}

// Null means "not found or not yours"; the page shows the same 404 for both.
export async function loadMeetPage(projectId: string): Promise<MeetPageData | null> {
  const found = await loadMeetings(projectId);
  if (!found) return null;

  const { project, meetings, viewerId } = found;
  const now = new Date();
  const { open, planned } = currentMeetings(meetings, now);
  const memberIds = project.members.map(({ userId }) => userId);
  return {
    project,
    viewerId,
    planned,
    open: open && { ...open, hours: openHours(open, now), best: bestHours(open, memberIds, now) },
    tomorrow: addDays(schoolDay(now), 1),
  };
}

export async function loadCalendarFile(projectId: string, meetingId: string): Promise<string | null> {
  const found = await loadMeetings(projectId);
  const meeting = found?.meetings.find((one: Meeting) => one.id === meetingId);
  if (!found || !meeting?.picked) return null;
  return calendarFile({ ...meeting, picked: meeting.picked }, found.project.name, new Date());
}
