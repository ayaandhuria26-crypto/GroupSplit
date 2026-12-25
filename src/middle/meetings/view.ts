import type { Meeting } from "@/backend/meetings/queries";
import type { JoinedMember } from "@/backend/tasks/queries";
import type { AttentionItem } from "@/middle/projects/overview/attention";
import { firstNameOf } from "@/middle/tasks/names";
import { quoted } from "@/middle/tasks/results";
import { openHours, startOf } from "./hours";

const HOUR_MS = 60 * 60 * 1000;

export const meetPath = (projectId: string) => `/projects/${projectId}/meet`;

export type OpenMeeting = Meeting & { picked: null };
export type PlannedMeeting = Meeting & { picked: string };

export type Meetings = {
  // The time the group is looking for right now, if any. Once every hour it
  // asked about is over, it isn't looking anymore.
  open: OpenMeeting | null;
  // Times that are set and not over, the next one first.
  planned: PlannedMeeting[];
};

export function currentMeetings(meetings: readonly Meeting[], now: Date): Meetings {
  return {
    open:
      meetings.find((meeting): meeting is OpenMeeting => meeting.picked === null && openHours(meeting, now).length > 0) ?? null,
    planned: meetings
      .filter((meeting): meeting is PlannedMeeting => meeting.picked !== null)
      .filter(({ picked }) => startOf(picked).getTime() + HOUR_MS > now.getTime())
      .sort((a, b) => a.picked.localeCompare(b.picked)),
  };
}

// For "Needs attention", until this person has answered.
export function meetingToAnswer(
  projectId: string,
  { open }: Meetings,
  members: readonly JoinedMember[],
  viewerId: string,
): AttentionItem[] {
  if (!open || open.answers.some(({ userId }) => userId === viewerId)) return [];
  return [
    {
      title: "When are you free to meet?",
      detail: `${firstNameOf(members, open.createdBy)} is looking for a time for ${quoted(open.topic)}.`,
      href: meetPath(projectId),
    },
  ];
}
