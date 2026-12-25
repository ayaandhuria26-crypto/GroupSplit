import type { MeetingQuestion } from "@/backend/meetings/queries";
import { addDays } from "@/middle/projects/addDays";
import { isValidIsoDate } from "@/middle/projects/validation";

export const TOPIC_MAX = 120;
export const DAY_CHOICES = [3, 5, 7];
const FURTHEST_DAYS = 60;

// Checks what somebody typed. Returns the question, or what is wrong with it.
export function readQuestion(
  raw: { topic: string; firstDay: string; days: string; firstHour: string; lastHour: string },
  today: string,
): MeetingQuestion | string {
  const topic = raw.topic.replace(/\s+/g, " ").trim();
  if (topic === "") return "Say what the meeting is about.";
  if (topic.length > TOPIC_MAX) return `Keep it under ${TOPIC_MAX} characters.`;

  const { firstDay } = raw;
  if (!isValidIsoDate(firstDay) || firstDay < today) return "Choose a first day that isn’t over yet.";
  if (firstDay > addDays(today, FURTHEST_DAYS)) return "That’s too far away. Choose a day in the next two months.";

  const [days, firstHour, lastHour] = [Number(raw.days), Number(raw.firstHour), Number(raw.lastHour)];
  const areHours = [firstHour, lastHour].every(Number.isInteger) && firstHour >= 0 && lastHour <= 24;
  if (!DAY_CHOICES.includes(days) || !areHours) return "Those days or hours didn’t work. Refresh the page and try again.";
  if (firstHour >= lastHour) return "The last hour has to come after the first one.";

  return { topic, firstDay, days, firstHour, lastHour };
}
