import { describe, expect, it } from "vitest";
import type { OpenNudge } from "@/backend/nudges/queries";
import { canPingAbout, isQuietTime, remindersToSend, type ReminderTask, type SentNudge } from "./rules";
import { isAnswer, openReminders } from "./view";

const today = "2027-01-12";
// Four in the afternoon in Virginia.
const now = new Date("2027-01-12T21:00:00Z");

describe("isQuietTime", () => {
  it("is from 9 at night to 8 in the morning, in school time", () => {
    const at = (time: string) => isQuietTime(new Date(`2027-01-12T${time}:00-05:00`));
    expect([at("20:59"), at("21:00"), at("23:30"), at("00:10"), at("07:59"), at("08:00")]).toEqual([
      false, true, true, true, true, false,
    ]);
    // In summer, Virginia is 4 hours behind UTC instead of 5.
    expect(isQuietTime(new Date("2027-07-12T12:00:00Z"))).toBe(false);
  });
});

describe("canPingAbout", () => {
  const can = (status: "todo" | "doing" | "done", dueDate: string | null) => canPingAbout({ status, dueDate }, today);

  it("opens 2 days before the due date when nobody has started", () => {
    expect([can("todo", "2027-01-15"), can("todo", "2027-01-14"), can("todo", today)]).toEqual([false, true, true]);
    expect(can("doing", "2027-01-13")).toBe(false);
  });

  it("is always open for late work, and never for finished work or without a date", () => {
    expect([can("doing", "2027-01-11"), can("todo", "2027-01-11")]).toEqual([true, true]);
    expect([can("done", "2027-01-11"), can("todo", null)]).toEqual([false, false]);
  });
});

describe("remindersToSend", () => {
  const task: ReminderTask = { id: "t", projectId: "p", ownerId: "leo", status: "todo", dueDate: "2027-01-13" };
  const sent = (at: string, changes: Partial<SentNudge> = {}): SentNudge => ({
    taskId: "t", toId: "leo", type: "notification", status: "sent", at, ...changes,
  });
  const send = (tasks: ReminderTask[], nudges: SentNudge[] = [], moment = now) =>
    remindersToSend(tasks, nudges, (project, person) => project === "p" && person === "sick", moment).length;

  it("reminds the day before when it isn't started, and from the due date on", () => {
    expect(send([task])).toBe(1);
    expect(send([{ ...task, status: "doing" }])).toBe(0);
    expect(send([{ ...task, status: "doing", dueDate: today }])).toBe(1);
    expect(send([{ ...task, dueDate: "2027-01-14" }])).toBe(0);
  });

  it("sends one a day about a task, whoever asked first", () => {
    expect(send([task], [sent("2027-01-12T15:00:00Z")])).toBe(0);
    expect(send([task], [sent("2027-01-12T15:00:00Z", { type: "urgent" })])).toBe(0);
    expect(send([task], [sent("2027-01-11T15:00:00Z")])).toBe(1);
    // It was about the person who had the task before.
    expect(send([task], [sent("2027-01-12T15:00:00Z", { toId: "sam" })])).toBe(1);
  });

  it("stops after 3 without an answer", () => {
    const three = ["09", "10", "11"].map((day) => sent(`2027-01-${day}T15:00:00Z`));
    expect(send([task], three)).toBe(0);
    expect(send([task], [{ ...three[0], status: "answered" }, three[1], three[2]])).toBe(1);
  });

  it("is silent at night and on a day off", () => {
    expect(send([task], [], new Date("2027-01-13T03:00:00Z"))).toBe(0);
    expect(send([{ ...task, ownerId: "sick" }])).toBe(0);
  });
});

describe("openReminders", () => {
  const nudge = (fromName: string | null, changes: Partial<OpenNudge["task"]> = {}): OpenNudge => ({
    type: fromName ? "urgent" : "notification",
    fromName,
    projectId: "p",
    projectName: "Bees",
    task: { id: "t", title: "Slides", status: "todo", dueDate: today, ownerId: "me", ...changes },
  });

  it("makes one reminder for each task, with everyone who asked", () => {
    const list = openReminders([nudge("Leo Park"), nudge(null), nudge("Sam Reed"), nudge("Leo Park")], "me");
    expect(list).toHaveLength(1);
    expect(list[0].from).toEqual(["Leo", "Sam"]);
  });

  it("leaves out work that is done or belongs to someone else now", () => {
    expect(openReminders([nudge(null, { status: "done" }), nudge(null, { id: "u", ownerId: "leo" })], "me")).toEqual([]);
  });

  it("only takes the two answers", () => {
    expect([isAnswer("on_it"), isAnswer("need_help"), isAnswer("toString"), isAnswer("")]).toEqual([true, true, false, false]);
  });
});
