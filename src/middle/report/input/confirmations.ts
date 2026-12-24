import type { Confirmation, ReportComment } from "@/backend/report/input";
import { isUuid } from "@/middle/projects/validation";
import type { StoredReport } from "../types";
import { viewReport } from "../views";

// Saying "this looks right" is about the numbers someone saw. When those change
// afterwards, their yes says nothing about the new ones.

// Whole percents, by person.
export type Percents = Record<string, number>;

// Moving this much or less is still the same number to a person.
const SMALL_CHANGE = 3;

// The percents the group sees. They're the same for everyone in it, but the
// teacher's can be different, because those may include private ratings.
// Null while there is nothing to go on yet.
export function groupPercents(report: StoredReport): Percents | null {
  const { people } = viewReport(report, new Map(), { as: "student", id: "" });
  const percents: Percents = {};
  for (const { id, share } of people) {
    if (share === null) return null;
    percents[id] = share;
  }
  return percents;
}

export function numbersChanged(seen: Percents, now: Percents): boolean {
  const people = Object.keys(now);
  if (Object.keys(seen).length !== people.length) return true;
  return people.some((id) => !Object.hasOwn(seen, id) || Math.abs(seen[id] - now[id]) > SMALL_CHANGE);
}

// The form sends "<person>:<percent on the screen>" for everyone in the group.
export function seenPercents(percents: Percents): string[] {
  return Object.entries(percents).map(([userId, percent]) => `${userId}:${percent}`);
}

export function parseSeenPercents(values: readonly unknown[]): Percents {
  const seen: Percents = {};
  for (const value of values) {
    const [userId, percent = ""] = typeof value === "string" ? value.split(":") : [""];
    if (isUuid(userId) && /^\d{1,3}$/.test(percent)) seen[userId] = Number(percent);
  }
  return seen;
}

export type GroupAnswer = {
  userId: string;
  name: string;
  // Place among the members, for personClass().
  index: number;
  isViewer: boolean;
  // "changed" is a yes from before the numbers changed.
  confirmed: "yes" | "changed" | "no";
  // Writing what is wrong is an answer too.
  commented: boolean;
};

export function groupAnswers(
  members: readonly { userId: string; name: string }[],
  viewerId: string | null,
  { confirmations, comments, percents }: {
    confirmations: readonly Confirmation[];
    comments: readonly Pick<ReportComment, "userId">[];
    percents: Percents | null;
  },
): GroupAnswer[] {
  return members.map(({ userId, name }, index) => {
    const yes = confirmations.find((confirmation) => confirmation.userId === userId);
    const stands = yes && percents && !numbersChanged(yes.shares, percents);
    return {
      userId,
      name,
      index,
      isViewer: userId === viewerId,
      confirmed: stands ? "yes" : yes ? "changed" : "no",
      commented: comments.some((comment) => comment.userId === userId),
    };
  });
}
