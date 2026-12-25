import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  isRatingOn,
  listConfirmations,
  listReportComments,
  loadMyRatings,
  type Confirmation,
  type ReportComment,
} from "@/backend/report/input";
import type { StoredReport } from "../types";
import { groupAnswers, groupPercents, type GroupAnswer, type Percents } from "./confirmations";
import { groupChangeNote, type Points } from "./ratings";

// Everything on the report page that comes from people and not from the files:
// ratings, "this looks right" and comments.

type Person = { userId: string; name: string };

export type RatingInput = {
  teammates: (Person & { index: number })[];
  // What this person gave before. Only they ever get to see it.
  points: Points;
  // Set when someone joined or left after that.
  groupChange: string | null;
  // How many have rated everyone. Never who, or what they gave. Null when unknown.
  raters: number | null;
};

export type CommentView = {
  id: string;
  name: string;
  // Place among the members, or -1 for someone who left.
  index: number;
  isViewer: boolean;
  body: string;
  createdAt: string;
};

export type ReportInput = {
  projectId: string;
  isOpen: boolean;
  // Null for the teacher, when the project is turned in and when rating is off.
  rating: RatingInput | null;
  // The percents the group sees. Null while there is nothing to go on yet.
  percents: Percents | null;
  // One for everyone in the group, in the usual order.
  answers: GroupAnswer[];
  // Oldest first.
  comments: CommentView[];
};

// What it is made from. This doesn't need the report, so a page can load both at
// the same time.
export type InputRows = {
  // What the rater gave. Null when they can't rate.
  points: Points | null;
  confirmations: Confirmation[];
  comments: ReportComment[];
};

// Takes the caller's own client. Teachers aren't in the group, so the page for
// them uses the admin client after checking the link, and has no rater.
export async function loadInputRows(supabase: SupabaseClient, projectId: string, raterId: string | null): Promise<InputRows> {
  const [points, confirmations, comments] = await Promise.all([
    raterId === null ? null : loadPoints(supabase, projectId, raterId),
    listConfirmations(supabase, projectId),
    listReportComments(supabase, projectId),
  ]);
  return { points, confirmations, comments };
}

async function loadPoints(supabase: SupabaseClient, projectId: string, raterId: string): Promise<Points | null> {
  const [isOn, points] = await Promise.all([isRatingOn(supabase, projectId), loadMyRatings(supabase, projectId, raterId)]);
  return isOn ? points : null;
}

export function reportInput(
  { points, confirmations, comments }: InputRows,
  {
    projectId,
    isOpen,
    members,
    viewerId,
    report,
  }: {
    projectId: string;
    isOpen: boolean;
    // In the order that gives everyone their color.
    members: Person[];
    // Null for the teacher.
    viewerId: string | null;
    // The report on the page, or null when it couldn't be worked out.
    report: StoredReport | null;
  },
): ReportInput {
  const percents = report && groupPercents(report);
  const teammates = members.map((member, index) => ({ ...member, index })).filter(({ userId }) => userId !== viewerId);

  return {
    projectId,
    isOpen,
    rating: points && { teammates, points, groupChange: groupChangeNote(points, teammates), raters: report && report.raters },
    percents,
    answers: groupAnswers(members, viewerId, { confirmations, comments, percents }),
    comments: comments.map(({ userId, ...comment }) => {
      const index = members.findIndex((member) => member.userId === userId);
      return {
        ...comment,
        name: members[index]?.name ?? "Former member",
        index,
        isViewer: userId !== null && userId === viewerId,
      };
    }),
  };
}
