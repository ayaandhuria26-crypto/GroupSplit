import { describe, expect, it } from "vitest";
import { statusText } from "@/frontend/status/statusText";
import { currentStatuses, stuckItems, type Status } from "./view";

const members = [
  { userId: "maya", name: "Maya Chen" },
  { userId: "leo", name: "Leo Park" },
];
const stuck: Status = { userId: "leo", kind: "stuck", note: "The photos won’t open", untilDay: null };
const busy: Status = { userId: "maya", kind: "busy", note: null, untilDay: "2027-02-21" };

describe("currentStatuses", () => {
  it("ends being busy after the last day, and leaves out people who left", () => {
    expect(currentStatuses([stuck, busy], members, "2027-02-21")).toEqual([stuck, busy]);
    expect(currentStatuses([stuck, busy], members, "2027-02-22")).toEqual([stuck]);
    expect(currentStatuses([stuck], [members[0]], "2027-02-21")).toEqual([]);
  });
});

describe("stuckItems", () => {
  it("tells the others, not the person who is stuck", () => {
    expect(stuckItems("p", [stuck, busy], members, "maya")).toEqual([
      { title: "Leo is stuck", detail: "The photos won’t open", href: "/projects/p/chat" },
    ]);
    expect(stuckItems("p", [stuck], members, "leo")).toEqual([]);
  });
});

describe("statusText", () => {
  it("is one short line", () => {
    expect(statusText(stuck)).toBe("Stuck: “The photos won’t open”");
    expect(statusText(busy)).toBe("Busy until Sun, Feb 21");
  });
});
