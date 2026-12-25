import { describe, expect, it } from "vitest";
import type { TogetherTag } from "@/backend/together/queries";
import { togetherEditors, type ConfirmedTag } from "./editors";
import { tagsToAnswer, tagViews } from "./view";

const day = "2027-01-12";
const tag = (tagged_by: string, tagged_user_id: string, changes: Partial<ConfirmedTag> = {}): ConfirmedTag => ({
  linked_item_id: "essay",
  section_ref: day,
  tagged_by,
  tagged_user_id,
  ...changes,
});

describe("togetherEditors", () => {
  const editors = (typed: string[], tags: ConfirmedTag[]) => togetherEditors(typed, "essay", day, tags);

  it("adds the teammates to what one of them typed, in both directions", () => {
    expect(editors(["maya"], [tag("maya", "leo")])).toEqual(["maya", "leo"]);
    expect(editors(["leo"], [tag("maya", "leo")])).toEqual(["leo", "maya"]);
  });

  it("keeps everyone of one session together", () => {
    expect(editors(["leo"], [tag("maya", "leo"), tag("maya", "sam")])).toEqual(["leo", "maya", "sam"]);
  });

  it("only counts for that file, that day and those people", () => {
    expect(editors(["maya"], [tag("maya", "leo", { linked_item_id: "slides" })])).toEqual(["maya"]);
    expect(editors(["maya"], [tag("maya", "leo", { section_ref: "2027-01-13" })])).toEqual(["maya"]);
    expect(editors(["nina"], [tag("maya", "leo")])).toEqual(["nina"]);
  });

  it("doesn't pass credit on from one session to another", () => {
    // Leo sat with Maya, and later with Sam. Maya and Sam never worked together.
    expect(editors(["maya"], [tag("maya", "leo"), tag("leo", "sam")])).toEqual(["maya", "leo"]);
  });
});

const members = [
  { userId: "me", name: "Maya Lopez" },
  { userId: "leo", name: "Leo Park" },
  { userId: "sam", name: "Sam Reed" },
];

describe("tagViews", () => {
  const view = (taggedBy: string, taggedUserId: string, isConfirmed: boolean) =>
    tagViews(
      [{ id: "t", fileId: "essay", day, taggedBy, taggedUserId, isConfirmed } satisfies TogetherTag],
      [{ id: "essay", title: "Report" }],
      members,
      "me",
    )[0];

  it("says who, and what the viewer can do about it", () => {
    expect(view("leo", "me", false)).toEqual({ id: "t", text: "You and Leo, “Report”", day, mine: "answer" });
    expect(view("me", "leo", false).mine).toBe("waiting");
    expect(view("me", "leo", true).mine).toBe("confirmed");
    expect(view("leo", "sam", false)).toMatchObject({ text: "Leo and Sam, “Report”", mine: null });
    expect(view("gone", "sam", true).text).toBe("A former member and Sam, “Report”");
  });
});

describe("tagsToAnswer", () => {
  const from = (taggedBy: string, isConfirmed = false): TogetherTag => ({
    id: taggedBy, fileId: "essay", day, taggedBy, taggedUserId: "me", isConfirmed,
  });
  const titles = (tags: TogetherTag[]) => tagsToAnswer("p", tags, members, "me").map(({ title }) => title);

  it("asks once, however many are waiting", () => {
    expect(titles([from("leo")])).toEqual(["Leo says you worked together"]);
    expect(titles([from("leo"), from("sam"), from("leo")])).toEqual(["Leo and Sam say you worked together"]);
  });

  it("is quiet about what is answered, and about what others have to answer", () => {
    expect(titles([from("leo", true), { ...from("me"), taggedUserId: "leo" }])).toEqual([]);
  });
});
