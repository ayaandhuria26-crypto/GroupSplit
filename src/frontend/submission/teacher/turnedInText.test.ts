import { describe, expect, it } from "vitest";
import { turnedInText } from "./turnedInText";

// 3:02 PM in Virginia.
const friday = "2027-01-15T20:02:00+00:00";

describe("turnedInText", () => {
  it.each([
    [null, "Turned in on Friday, January 15, 2027 at 3:02 PM."],
    ["2027-01-15", "Turned in on Friday, January 15, 2027 at 3:02 PM. That’s the due date the group set."],
    ["2027-01-16", "Turned in on Friday, January 15, 2027 at 3:02 PM. That’s 1 day before the due date the group set, January 16."],
    ["2027-01-12", "Turned in on Friday, January 15, 2027 at 3:02 PM. That’s 3 days after the due date the group set, January 12."],
  ])("compares the day with the due date %s", (dueDate, text) => {
    expect(turnedInText(friday, dueDate)).toBe(text);
  });

  it("is still on time at 11:30 PM in Virginia, when it’s already tomorrow in UTC", () => {
    expect(turnedInText("2027-01-16T04:30:00+00:00", "2027-01-15")).toBe(
      "Turned in on Friday, January 15, 2027 at 11:30 PM. That’s the due date the group set.",
    );
  });
});
