import { describe, expect, it } from "vitest";
import { projectRecord } from "./projectRecord";
import { copy, edit, member, ratings, rows, task } from "./testData";

const NOW = new Date("2027-01-06T20:00:00Z");

describe("projectRecord", () => {
  it("lists the people who joined, in the order they came", () => {
    const record = projectRecord(
      rows({ members: [member("maya"), member("never", { user_id: null, joined_at: null, profile: null }), member("leo")] }),
      NOW,
    );
    expect(record.members).toEqual(["maya", "leo"]);
  });

  it("counts school days, not days in UTC", () => {
    const late = "2027-01-05T03:30:00+00:00"; // still January 4 in Virginia
    const record = projectRecord(
      rows({
        project: { ...rows().project, created_at: late },
        tasks: [task("maya", { status: "done", completed_at: late })],
        checkins: [{ user_id: "leo", created_at: late }],
        comments: [{ sender_id: "sam", task_id: "t1", sent_at: late }],
        edits: [edit("maya", null, { occurred_at: late })],
      }),
      NOW,
    );

    expect(record.days).toEqual(["2027-01-04", "2027-01-05", "2027-01-06"]);
    expect(record.tasks[0].completed_day).toBe("2027-01-04");
    expect(record.checkins).toEqual([{ user: "leo", day: "2027-01-04" }]);
    expect(record.messages).toEqual([{ user: "sam", day: "2027-01-04", task_id: "t1" }]);
    expect(record.events[0].day).toBe("2027-01-04");
  });

  it("ends the project at midnight after the due date", () => {
    expect(projectRecord(rows(), NOW).deadline).toBe("2027-01-16T05:00:00.000Z");
    expect(projectRecord(rows({ project: { ...rows().project, due_date: null } }), NOW).deadline).toBeNull();
  });

  // Python compares moments as text, and "…00+00:00" sorts before "…00.5+00:00".
  it("writes every moment the same way", () => {
    const record = projectRecord(
      rows({
        copies: [
          copy("c1", "2027-01-05T15:00:00+00:00", ""),
          copy("c2", "2027-01-05T15:02:00.123456+00:00", "Hello.", { previous_check_at: "2027-01-05T15:00:00.5+00:00" }),
        ],
        edits: [edit("maya", "c2", { occurred_at: "2027-01-05T10:01:59-05:00" })],
        tasks: [task("maya", { status: "done", completed_at: "2027-01-05T15:00:00+00:00" })],
      }),
      NOW,
    );

    expect(record.files[0].copies.map(({ time, checked_before }) => [time, checked_before])).toEqual([
      ["2027-01-05T15:00:00.000Z", null],
      ["2027-01-05T15:02:00.123Z", "2027-01-05T15:00:00.500Z"],
    ]);
    expect(record.events[0].time).toBe("2027-01-05T15:01:59.000Z");
    expect(record.tasks[0].finished).toBe("2027-01-05T15:00:00.000Z");
    expect(record.started).toBe("2027-01-04T15:00:00.000Z");
  });

  describe("tasks", () => {
    it("translates the sizes to the names Python uses", () => {
      const tasks = [task("maya", { size: "S" }), task("leo", { size: "M" }), task("sam", { size: "L" })];
      expect(projectRecord(rows({ tasks }), NOW).tasks.map(({ complexity }) => complexity)).toEqual([
        "Simple",
        "Moderate",
        "Complex",
      ]);
    });

    it("counts a task as agreed when everyone who is in the group now agreed", () => {
      const tasks = [
        task("maya", { agreed_by: ["maya", "leo", "sam"] }),
        task("maya", { agreed_by: ["maya", "leo"] }),
        task("maya", { agreed_by: ["maya", "leo", "sam", "someone-who-left"] }),
        task("maya", { agreed_by: ["maya", "leo", "someone-who-left"] }),
      ];
      expect(projectRecord(rows({ tasks }), NOW).tasks.map(({ agreed }) => agreed)).toEqual([true, false, true, false]);
    });
  });

  describe("files", () => {
    it("sends each line of text once", () => {
      const [file] = projectRecord(
        rows({
          copies: [
            copy("c1", "2027-01-05T15:00:00+00:00", "Title\n\nFirst."),
            copy("c2", "2027-01-05T15:02:00+00:00", "Title\n\nFirst.\nSecond.\n"),
          ],
          edits: [edit("maya", "c2")],
        }),
        NOW,
      ).files;

      expect(file.lines).toEqual(["Title", "", "First.", "Second."]);
      expect(file.copies.map(({ lines }) => lines)).toEqual([
        [0, 1, 2],
        [0, 1, 2, 3, 1],
      ]);
    });

    it("shares what was typed with teammates who worked on it together that day", () => {
      const [file] = projectRecord(
        rows({
          copies: [
            copy("c1", "2027-01-05T15:00:00+00:00", "Old."),
            copy("c2", "2027-01-05T15:02:00+00:00", "Old. New."),
            copy("c3", "2027-01-06T15:02:00+00:00", "Old. New. Newer."),
          ],
          edits: [edit("maya", "c2"), edit("maya", "c3")],
          together: [{ linked_item_id: "essay", section_ref: "2027-01-05", tagged_by: "leo", tagged_user_id: "maya" }],
        }),
        NOW,
      ).files;

      expect(file.copies.map(({ editors }) => editors)).toEqual([["before"], ["maya", "leo"], ["maya"]]);
    });

    it("gives nobody credit for the words that were already there", () => {
      const [file] = projectRecord(
        rows({
          copies: [copy("c1", "2027-01-05T15:00:00+00:00", "Old."), copy("c2", "2027-01-05T15:02:00+00:00", "Old. New.")],
          edits: [edit("maya", "c1", { type: "before_tracking" }), edit("leo", "c2")],
        }),
        NOW,
      ).files;

      expect(file.copies.map(({ editors }) => editors)).toEqual([["before"], ["leo"]]);
    });

    it("keeps the copies of different files apart", () => {
      const { files } = projectRecord(
        rows({
          files: [...rows().files, { id: "slides", title: "Slides", mime_type: null }],
          copies: [
            copy("e1", "2027-01-05T15:00:00+00:00", "Essay."),
            copy("s1", "2027-01-05T15:01:00+00:00", "Slides.", { linked_item_id: "slides" }),
            copy("s2", "2027-01-05T15:03:00+00:00", "Slides. More.", { linked_item_id: "slides" }),
          ],
          edits: [edit("sam", "s2", { linked_item_id: "slides" })],
        }),
        NOW,
      );

      expect(files.map(({ id, copies }) => [id, copies.map(({ editors }) => editors)])).toEqual([
        ["essay", [["before"]]],
        ["slides", [["before"], ["sam"]]],
      ]);
    });

    it("says who edited when it wasn't somebody in the group", () => {
      const at = (minute: number) => `2027-01-05T15:0${minute}:00+00:00`;
      const { files } = projectRecord(
        rows({
          copies: [1, 2, 3, 4, 5, 6].map((minute) => copy(`c${minute}`, at(minute), `Copy ${minute}.`)),
          edits: [
            edit(null, "c2", { external_editor_email: "Home@mail.example" }),
            edit(null, "c3", { external_editor_email: "other@mail.example" }),
            edit(null, "c4", { external_editor_email: "home@mail.example" }),
            edit(null, "c5"),
            edit("left-the-group", "c6"),
          ],
        }),
        NOW,
      );

      expect(files[0].copies.map(({ editors }) => editors)).toEqual([
        ["before"],
        ["outside-1"],
        ["outside-2"],
        ["outside-1"],
        ["unknown"],
        ["left-the-group"],
      ]);
      expect(JSON.stringify(files)).not.toContain("mail.example");
    });

    it("counts what somebody wrote before they joined", () => {
      const edits = [edit(null, "c2", { external_editor_email: "Leo@School.example" })];
      const copies = [copy("c1", "2027-01-05T15:00:00+00:00", ""), copy("c2", "2027-01-05T15:02:00+00:00", "Hi.")];

      const joined = projectRecord(rows({ copies, edits }), NOW);
      expect(joined.files[0].copies[1].editors).toEqual(["leo"]);
      expect(joined.events[0].user).toBe("leo");

      const members = [member("maya"), member("leo", { joined_at: null })];
      expect(projectRecord(rows({ members, copies, edits }), NOW).files[0].copies[1].editors).toEqual(["outside-1"]);
    });
  });

  describe("ratings", () => {
    const full = ratings({ maya: { leo: 60, sam: 40 }, leo: { maya: 50, sam: 50 } });

    it("uses the ratings of everyone who rated the whole group", () => {
      expect(projectRecord(rows({ ratings: full }), NOW).ratings).toEqual([
        { rater: "maya", ratee: "leo", points: 60 },
        { rater: "maya", ratee: "sam", points: 40 },
        { rater: "leo", ratee: "maya", points: 50 },
        { rater: "leo", ratee: "sam", points: 50 },
      ]);
    });

    it("leaves out a rating from before somebody joined", () => {
      const members = [...rows().members, member("zoe")];
      const redone = ratings({ leo: { maya: 30, sam: 30, zoe: 40 } });
      const kept = projectRecord(rows({ members, ratings: [...full.slice(0, 2), ...redone] }), NOW).ratings;
      expect(new Set(kept.map(({ rater }) => rater))).toEqual(new Set(["leo"]));
    });

    it("leaves out the ratings of somebody who left", () => {
      const members = [member("leo"), member("sam")];
      expect(projectRecord(rows({ members, ratings: ratings({ maya: { leo: 60, sam: 40 } }) }), NOW).ratings).toEqual([]);
    });

    it("sends none when rating is switched off", () => {
      const project = { ...rows().project, peer_rating_enabled: false };
      expect(projectRecord(rows({ project, ratings: full }), NOW).ratings).toEqual([]);
    });
  });

  it("tells answered nudges from the others", () => {
    const nudges = [
      { to_id: "leo", status: "answered" },
      { to_id: "leo", status: "sent" },
    ];
    expect(projectRecord(rows({ nudges }), NOW).nudges).toEqual([
      { user: "leo", answered: true },
      { user: "leo", answered: false },
    ]);
  });
});
