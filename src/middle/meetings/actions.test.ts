import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Meeting } from "@/backend/meetings/queries";
import { ProjectQueryError } from "@/backend/projects/queries";

const { state, backend, notify } = vi.hoisted(() => ({
  state: { meetings: [] as unknown[] },
  backend: { addMeeting: vi.fn(), pickHour: vi.fn(), removeMeeting: vi.fn(), saveFreeHours: vi.fn() },
  notify: vi.fn(),
}));

vi.mock("@/middle/projects/change", async (original) => ({
  ...(await original<object>()),
  changeProject: (_form: FormData, change: (context: object) => Promise<string | null>) =>
    change({
      supabase: {},
      project: { id: "p1", creatorId: "maya", members: [{ userId: "maya", name: "Maya Chen" }, { userId: "leo", name: "Leo Park" }] },
      userId: "leo",
    }),
}));
vi.mock("@/middle/push/notify", () => ({ notify }));
vi.mock("@/backend/meetings/queries", () => ({ ...backend, listMeetings: async () => state.meetings }));

const { askToMeetAction, pickHourAction } = await import("./actions");

const question = (changes: Partial<Meeting> = {}): Meeting => ({
  id: "m1",
  createdBy: "maya",
  topic: "Slides",
  firstDay: "2027-02-20",
  days: 2,
  firstHour: 15,
  lastHour: 18,
  picked: null,
  answers: [],
  ...changes,
});

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

const ASK = form({ topic: "The talk", firstDay: "2027-02-20", days: "3", firstHour: "15", lastHour: "18" });
const PICK = form({ meetingId: "m1", hour: "2027-02-20T16" });

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ now: new Date("2027-02-19T12:00:00Z") });
  state.meetings = [];
});

describe("picking the hour", () => {
  beforeEach(() => {
    state.meetings = [question()];
  });

  it("tells the others", async () => {
    backend.pickHour.mockResolvedValue(true);
    expect(await pickHourAction(null, PICK)).toMatchObject({ ok: true, message: "Set: Sat, Feb 20, 4 to 5 PM. Your group can see it." });
    expect(notify).toHaveBeenCalledWith(["maya"], expect.objectContaining({ title: "You’re meeting Sat, Feb 20, 4 to 5 PM" }));
  });

  it("does nothing when somebody else picked one at the same moment", async () => {
    backend.pickHour.mockResolvedValue(false);
    expect(await pickHourAction(null, PICK)).toMatchObject({ ok: false, message: expect.stringContaining("already picked a time") });
    expect(notify).not.toHaveBeenCalled();
  });
});

describe("asking for a time", () => {
  it("is refused while the group is looking for one", async () => {
    state.meetings = [question()];
    expect(await askToMeetAction(null, ASK)).toMatchObject({ ok: false, message: "Your group is already looking for a time." });
    expect(backend.addMeeting).not.toHaveBeenCalled();
  });

  it("says the same when somebody else asked at the same moment", async () => {
    backend.addMeeting.mockRejectedValue(new ProjectQueryError("addMeeting: duplicate key", "23505"));
    expect(await askToMeetAction(null, ASK)).toMatchObject({ ok: false, message: "Your group is already looking for a time." });
    expect(notify).not.toHaveBeenCalled();
  });

  it("replaces a question whose hours are all over", async () => {
    state.meetings = [question({ id: "old", firstDay: "2027-02-10" }), question({ id: "set", picked: "2027-02-11T16" })];
    expect(await askToMeetAction(null, ASK)).toMatchObject({ ok: true });
    expect(backend.removeMeeting.mock.calls).toEqual([[{}, "p1", "old"]]);
    expect(backend.removeMeeting.mock.invocationCallOrder[0]).toBeLessThan(backend.addMeeting.mock.invocationCallOrder[0]);
  });
});
