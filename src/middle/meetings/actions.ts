"use server";

import { addMeeting, listMeetings, pickHour, removeMeeting, saveFreeHours } from "@/backend/meetings/queries";
import { ProjectQueryError } from "@/backend/projects/queries";
import { changeProject, field, type ProjectChange } from "@/middle/projects/change";
import { schoolDay } from "@/middle/projects/schoolDay";
import { notify } from "@/middle/push/notify";
import { firstNameOf } from "@/middle/tasks/names";
import { formatHour, openHours } from "./hours";
import { readQuestion } from "./question";
import { currentMeetings, meetPath, type OpenMeeting } from "./view";

export type MeetState = { ok: boolean; message: string; at: number };

const NOT_OPEN = "Your group already picked a time, or stopped looking for one.";
const LOOKING = "Your group is already looking for a time.";

export async function askToMeetAction(_previous: MeetState | null, formData: FormData): Promise<MeetState> {
  const error = await changeProject(formData, async ({ supabase, project, userId }) => {
    const now = new Date();
    const question = readQuestion(
      {
        topic: field(formData, "topic"),
        firstDay: field(formData, "firstDay"),
        days: field(formData, "days"),
        firstHour: field(formData, "firstHour"),
        lastHour: field(formData, "lastHour"),
      },
      schoolDay(now),
    );
    if (typeof question === "string") return question;
    if (openHours(question, now).length === 0) return "Those hours are over already. Choose a later day.";

    const meetings = await listMeetings(supabase, project.id);
    if (currentMeetings(meetings, now).open) return LOOKING;
    // Nobody picked an hour the last time, and now they are all over.
    const old = meetings.find(({ picked }) => picked === null);
    if (old) await removeMeeting(supabase, project.id, old.id);

    try {
      await addMeeting(supabase, project.id, userId, question);
    } catch (problem) {
      // Somebody else asked at the same moment.
      if (problem instanceof ProjectQueryError && problem.code === "23505") return LOOKING;
      throw problem;
    }
    notify(others(project.members, userId), {
      title: "When are you free to meet?",
      body: `${firstNameOf(project.members, userId)} is looking for a time: ${question.topic}`,
      url: meetPath(project.id),
    });
    return null;
  });
  return { ok: !error, message: error ?? "Asked. Now mark when you’re free yourself.", at: Date.now() };
}

export async function saveFreeHoursAction(_previous: MeetState | null, formData: FormData): Promise<MeetState> {
  let count = 0;
  const error = await changeOpenMeeting(formData, async ({ supabase, userId }, meeting) => {
    // Only hours that were asked about, and that aren't over.
    const possible = openHours(meeting, new Date());
    const free = possible.filter((slot) => formData.getAll("free").includes(slot));
    count = free.length;
    await saveFreeHours(supabase, meeting.id, userId, free);
    return null;
  });
  const saved = count === 0 ? "Saved. Your group sees that none of these work for you." : "Saved. Your group sees when you’re free.";
  return { ok: !error, message: error ?? saved, at: Date.now() };
}

export async function pickHourAction(_previous: MeetState | null, formData: FormData): Promise<MeetState> {
  const hour = field(formData, "hour");
  const error = await changeOpenMeeting(formData, async ({ supabase, project, userId }, meeting) => {
    if (!openHours(meeting, new Date()).includes(hour)) return "That hour is over. Pick another one.";
    if (!(await pickHour(supabase, project.id, meeting.id, hour))) return NOT_OPEN;
    notify(others(project.members, userId), {
      title: `You’re meeting ${formatHour(hour)}`,
      body: meeting.topic,
      url: meetPath(project.id),
    });
    return null;
  });
  return { ok: !error, message: error ?? `Set: ${formatHour(hour)}. Your group can see it.`, at: Date.now() };
}

export async function cancelMeetingAction(_previous: MeetState | null, formData: FormData): Promise<MeetState> {
  const error = await changeProject(formData, async ({ supabase, project, userId }) => {
    const meetingId = field(formData, "meetingId");
    const meeting = (await listMeetings(supabase, project.id)).find(({ id }) => id === meetingId);
    // Somebody else was faster.
    if (!meeting) return null;
    if (meeting.createdBy !== userId && project.creatorId !== userId) return "Only the person who asked can cancel this.";
    await removeMeeting(supabase, project.id, meeting.id);
    return null;
  });
  return { ok: !error, message: error ?? "Cancelled.", at: Date.now() };
}

// Answers and picks only count while the group is still looking for a time.
function changeOpenMeeting(
  formData: FormData,
  change: (context: ProjectChange, meeting: OpenMeeting) => Promise<string | null>,
): Promise<string | null> {
  return changeProject(formData, async (context) => {
    const { open } = currentMeetings(await listMeetings(context.supabase, context.project.id), new Date());
    if (!open || open.id !== field(formData, "meetingId")) return NOT_OPEN;
    return change(context, open);
  });
}

function others(members: readonly { userId: string }[], userId: string): string[] {
  return members.map((member) => member.userId).filter((id) => id !== userId);
}
