import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { lastMessageTimes, listUnread } from "@/backend/chat/queries";
import { listCheckIns } from "@/backend/checkins/queries";
import { listFileTracking } from "@/backend/files/queries";
import { listMeetings } from "@/backend/meetings/queries";
import { listOpenNudges } from "@/backend/nudges/queries";
import { listTaskChanges } from "@/backend/projects/overview";
import { findProject } from "@/backend/projects/queries";
import { listStatuses } from "@/backend/status/queries";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { listTogetherTags } from "@/backend/together/queries";
import { requireUser } from "@/middle/auth/session";
import { unreadItems } from "@/middle/chat/unread";
import { checkInsView, type CheckIns } from "@/middle/checkins/view";
import { sendTeacherToClass } from "@/middle/classes/load";
import { currentMeetings, meetingToAnswer, type Meetings } from "@/middle/meetings/view";
import { openReminders, type Reminder } from "@/middle/nudges/view";
import { currentStatuses, stuckItems, type Status } from "@/middle/status/view";
import { tagsToAnswer } from "@/middle/together/view";
import { buildInviteLink } from "./invite";
import { buildOverview, type ProjectOverview } from "./overview/buildOverview";
import { quietTasks } from "./overview/quiet";
import { schoolDay } from "./schoolDay";
import { isUuid } from "./validation";

export type ProjectHome = ProjectOverview & {
  viewerId: string;
  inviteLink: string;
  reminders: Reminder[];
  checkIns: CheckIns;
  meetings: Meetings;
  statuses: Status[];
};

// Null means "not found or not yours"; the page shows the same 404 for both
// so nobody can probe which project ids exist.
// cache() lets the page and its browser-tab title share one load.
export const loadProjectHome = cache(async (projectId: string): Promise<ProjectHome | null> => {
  const user = await requireUser(`/projects/${projectId}`);
  if (!isUuid(projectId)) return null;

  const supabase = await createSupabaseServerClient();
  const [project, tracking, changes, unread, checkIns, lastMessages, nudges, tags, allMeetings, allStatuses] = await Promise.all([
    findProject(supabase, projectId),
    orNull("File tracking", listFileTracking(supabase, projectId)),
    orNull("Task changes", listTaskChanges(supabase, projectId)),
    orNull("New messages", listUnread(supabase, projectId, user.id)),
    orNull("Check-ins", listCheckIns(supabase, projectId)),
    orNull("Last messages", lastMessageTimes(supabase, projectId)),
    orNull("Reminders", listOpenNudges(supabase, user.id)),
    orNull("Work done together", listTogetherTags(supabase, projectId)),
    orNull("Meetings", listMeetings(supabase, projectId)),
    orNull("Statuses", listStatuses(supabase, projectId)),
  ]);
  if (!project) return null;
  if (!project.members.some((member) => member.userId === user.id && member.joinedAt !== null)) {
    await sendTeacherToClass(supabase, projectId, user.id);
    return null;
  }

  const now = new Date();
  const overview = buildOverview({ project, tracking, changes, viewerId: user.id, now });
  const members = overview.people.flatMap(({ standing, userId, name }) =>
    standing === "joined" && userId ? [{ userId, name }] : [],
  );

  const meetings = currentMeetings(allMeetings ?? [], now);
  const statuses = currentStatuses(allStatuses ?? [], members, schoolDay(now));

  if (project.status === "active") {
    overview.attention.unshift(...meetingToAnswer(projectId, meetings, members, user.id));
    if (tags) overview.attention.unshift(...tagsToAnswer(projectId, tags, members, user.id));
    if (unread) overview.attention.unshift(...unreadItems(projectId, unread, project.tasks, members, user.id));
    if (checkIns && lastMessages) {
      // The last day somebody wrote anything, in a message or a check-in.
      const lastWords = new Map([...lastMessages].map(([userId, at]) => [userId, schoolDay(new Date(at))]));
      for (const { userId, createdAt } of checkIns) {
        const day = schoolDay(new Date(createdAt));
        if (day > (lastWords.get(userId) ?? "")) lastWords.set(userId, day);
      }
      overview.attention.push(...quietTasks(projectId, overview.openTasks, members, lastWords, user.id, schoolDay(now)));
    }
    overview.attention.unshift(...stuckItems(projectId, statuses, members, user.id));
  }

  return {
    ...overview,
    viewerId: user.id,
    meetings,
    statuses,
    reminders: openReminders(nudges ?? [], user.id).filter((reminder) => reminder.projectId === projectId),
    checkIns: checkInsView(checkIns ?? [], project, overview.people, user.id, now),
    inviteLink: buildInviteLink(await requestOrigin(), project.inviteCode),
  };
});

// For the parts the page can do without: if one fails, the rest still shows.
function orNull<T>(what: string, query: Promise<T>): Promise<T | null> {
  return query.catch((error) => {
    console.error(`${what} could not be loaded:`, error instanceof Error ? error.message : error);
    return null;
  });
}

// The address of this site, for links that people send to each other.
export async function requestOrigin(): Promise<string> {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "localhost:3000";
  const forwardedProto = headerList.get("x-forwarded-proto");
  const proto = forwardedProto ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto.split(",")[0].trim()}://${host.split(",")[0].trim()}`;
}
