import { describe, expect, it } from "vitest";
import type { Meeting } from "@/backend/meetings/queries";
import { calendarFile } from "./calendarFile";
import { bestHours, formatHour, hourSpan, openHours, startOf } from "./hours";
import { readQuestion } from "./question";
import { currentMeetings, meetingToAnswer } from "./view";

const meeting = (changes: Partial<Meeting> = {}): Meeting => ({
  id: "m1",
  createdBy: "leo",
  topic: "Slides",
  firstDay: "2027-02-20",
  days: 2,
  firstHour: 15,
  lastHour: 18,
  picked: null,
  answers: [],
  ...changes,
});
const EARLY = new Date("2027-02-19T12:00:00Z");

describe("hours", () => {
  it("start in school time, in winter and in summer", () => {
    expect(startOf("2027-02-21T16").toISOString()).toBe("2027-02-21T21:00:00.000Z");
    expect(startOf("2027-06-01T16").toISOString()).toBe("2027-06-01T20:00:00.000Z");
  });

  it("are written the way people say them", () => {
    expect(formatHour("2027-02-21T16")).toBe("Sun, Feb 21, 4 to 5 PM");
    expect(hourSpan("2027-02-21T11")).toBe("11 AM to 12 PM");
    expect(hourSpan("2027-02-21T12")).toBe("12 to 1 PM");
    expect(hourSpan("2027-02-21T23")).toBe("11 PM to 12 AM");
  });

  it("can't be chosen once they have started", () => {
    expect(openHours(meeting(), EARLY)).toHaveLength(6);
    // Half past three on the first day.
    expect(openHours(meeting(), new Date("2027-02-20T20:30:00Z"))).toEqual([
      "2027-02-20T16", "2027-02-20T17", "2027-02-21T15", "2027-02-21T16", "2027-02-21T17",
    ]);
  });
});

describe("bestHours", () => {
  const answers = [
    { userId: "leo", free: ["2027-02-20T16", "2027-02-21T15", "2027-02-21T16"] },
    { userId: "maya", free: ["2027-02-20T16", "2027-02-21T16", "2027-02-21T17"] },
    { userId: "sam", free: ["2027-02-21T16", "2027-02-21T17"] },
  ];

  it("puts the hour that suits the most people first, then the earliest", () => {
    expect(bestHours(meeting({ answers }), ["leo", "maya", "sam"], EARLY)).toEqual([
      { slot: "2027-02-21T16", free: ["leo", "maya", "sam"] },
      { slot: "2027-02-20T16", free: ["leo", "maya"] },
      { slot: "2027-02-21T17", free: ["maya", "sam"] },
    ]);
  });

  it("leaves out people who left the group, and hours for one person", () => {
    expect(bestHours(meeting({ answers }), ["leo", "maya"], EARLY).map(({ slot }) => slot)).toEqual(["2027-02-20T16", "2027-02-21T16"]);
    expect(bestHours(meeting({ answers }), ["leo"], EARLY)).toEqual([]);
  });
});

describe("readQuestion", () => {
  const typed = { topic: " The  talk ", firstDay: "2027-02-20", days: "5", firstHour: "15", lastHour: "21" };

  it("accepts what the form sends", () => {
    expect(readQuestion(typed, "2027-02-19")).toEqual({ topic: "The talk", firstDay: "2027-02-20", days: 5, firstHour: 15, lastHour: 21 });
  });

  it.each([
    [{ topic: " " }, /what the meeting is about/],
    [{ firstDay: "2027-02-18" }, /isn’t over yet/],
    [{ firstDay: "2027-06-18" }, /too far/],
    [{ firstDay: "soon" }, /isn’t over yet/],
    [{ firstHour: "21", lastHour: "15" }, /has to come after/],
    [{ firstHour: "-1" }, /didn’t work/],
    [{ lastHour: "25" }, /didn’t work/],
    [{ days: "400" }, /didn’t work/],
    [{ days: "" }, /didn’t work/],
  ])("explains what is wrong with %o", (change, message) => {
    expect(readQuestion({ ...typed, ...change }, "2027-02-19")).toMatch(message);
  });
});

describe("currentMeetings", () => {
  it("shows a meeting until it's over, the next one first", () => {
    const list = [
      meeting({ id: "later", picked: "2027-02-21T16" }),
      meeting({ id: "now", picked: "2027-02-20T16" }),
      meeting({ id: "over", picked: "2027-02-20T15" }),
      meeting({ id: "open" }),
    ];
    const { open, planned } = currentMeetings(list, new Date("2027-02-20T21:30:00Z"));
    expect(open?.id).toBe("open");
    expect(planned.map(({ id }) => id)).toEqual(["now", "later"]);
  });

  it("stops looking for a time once the last hour has started", () => {
    expect(currentMeetings([meeting()], new Date("2027-02-21T21:59:00Z")).open?.id).toBe("m1");
    expect(currentMeetings([meeting()], new Date("2027-02-21T22:00:00Z")).open).toBeNull();
  });
});

describe("meetingToAnswer", () => {
  const members = [{ userId: "leo", name: "Leo Park" }, { userId: "maya", name: "Maya Chen" }];
  const ask = (answers: Meeting["answers"]) => meetingToAnswer("p", currentMeetings([meeting({ answers })], EARLY), members, "maya");

  it("asks until there's an answer, also when nothing works", () => {
    expect(ask([])).toEqual([
      { title: "When are you free to meet?", detail: "Leo is looking for a time for “Slides”.", href: "/projects/p/meet" },
    ]);
    expect(ask([{ userId: "maya", free: [] }])).toEqual([]);
  });
});

describe("calendarFile", () => {
  it("has the right hour, and can't be broken by a name", () => {
    const file = calendarFile({ id: "m1", topic: "Slides, then lunch\r\nBEGIN:VEVENT\rEND:VEVENT", picked: "2027-02-21T16" }, "Cells", EARLY);
    expect(file).toContain("DTSTART:20270221T210000Z\r\nDTEND:20270221T220000Z\r\n");
    expect(file).toContain("SUMMARY:Slides\\, then lunch BEGIN:VEVENT END:VEVENT (Cells)\r\n");
    expect(file.match(/^BEGIN:VEVENT/gm)).toHaveLength(1);
  });
});
