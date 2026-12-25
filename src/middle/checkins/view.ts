import type { CheckIn } from "@/backend/checkins/queries";
import type { ProjectDetail } from "@/backend/projects/queries";
import type { GroupPerson } from "@/middle/projects/overview/groupPeople";
import { schoolDay } from "@/middle/projects/schoolDay";
import { checkInDays, isCheckInOpen } from "./schedule";

export type CheckInView = {
  id: string;
  name: string;
  isViewer: boolean;
  // Their place in the group, which gives them their colour. -1 for someone who left.
  index: number;
  day: string;
  did: string;
  blockers: string | null;
};

export type CheckIns = { isOpen: boolean; list: CheckInView[] };

export function checkInsView(
  checkIns: readonly CheckIn[],
  project: Pick<ProjectDetail, "createdAt" | "dueDate" | "status">,
  people: readonly GroupPerson[],
  viewerId: string,
  now: Date,
): CheckIns {
  const joined = people.filter((person) => person.standing === "joined");
  return {
    isOpen: project.status === "active" && mayCheckIn(checkIns, project, viewerId, now),
    list: checkIns.map((checkIn) => {
      const index = joined.findIndex((person) => person.userId === checkIn.userId);
      return {
        id: checkIn.id,
        name: joined[index]?.name ?? "Former member",
        isViewer: checkIn.userId === viewerId,
        index,
        day: schoolDay(new Date(checkIn.createdAt)),
        did: checkIn.did,
        blockers: checkIn.blockers,
      };
    }),
  };
}

export function mayCheckIn(
  checkIns: readonly CheckIn[],
  project: Pick<ProjectDetail, "createdAt" | "dueDate">,
  userId: string,
  now: Date,
): boolean {
  const today = schoolDay(now);
  const own = checkIns.filter((checkIn) => checkIn.userId === userId).map(({ createdAt }) => schoolDay(new Date(createdAt)));
  return isCheckInOpen(checkInDays(schoolDay(new Date(project.createdAt)), project.dueDate, today), own, today);
}
