import { endOfSchoolDay, schoolDay } from "@/middle/projects/schoolDay";

// The made-up project always ran in the last two weeks, whatever today is. Its
// story counts in school days: day 1 is the day the group started, and LAST_DAY
// is the last school day before today. Day 10 is the first one after today.

export const LAST_DAY = 9;

export type Calendar = {
  // Like "2027-01-15".
  date: (day: number) => string;
  // A time on a school day in New York, like "15:30".
  moment: (day: number, time: string) => Date;
};

export function calendar(now: Date): Calendar {
  const today = schoolDay(now);
  const date = (day: number) => dateOf(day, today);
  return {
    date,
    moment: (day, time) => {
      const [hours, minutes] = time.split(":").map(Number);
      const minutesLeft = 24 * 60 - hours * 60 - minutes;
      return new Date(endOfSchoolDay(date(day)).getTime() - minutesLeft * 60_000);
    },
  };
}

function dateOf(day: number, today: string): string {
  const isPast = day <= LAST_DAY;
  let steps = isPast ? LAST_DAY + 1 - day : day - LAST_DAY;

  const date = new Date(`${today}T00:00:00Z`);
  while (steps > 0) {
    date.setUTCDate(date.getUTCDate() + (isPast ? -1 : 1));
    const isWeekend = date.getUTCDay() === 0 || date.getUTCDay() === 6;
    if (!isWeekend) steps--;
  }
  return date.toISOString().slice(0, 10);
}
