import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectQueryError } from "@/backend/projects/queries";
import { ON_THE_LIST } from "./rules";

const addDaysOff = vi.hoisted(() => vi.fn());

vi.mock("@/middle/projects/change", async (original) => ({
  ...(await original<object>()),
  changeProject: (_form: FormData, change: (context: object) => Promise<string | null>) =>
    change({ supabase: {}, project: { id: "p1", members: [] }, userId: "leo" }),
}));
vi.mock("@/backend/daysOff/queries", () => ({ addDaysOff, listDaysOff: async () => [], removeDayOff: vi.fn() }));

const { addDaysOffAction } = await import("./actions");

beforeEach(() => vi.resetAllMocks());

describe("adding days off", () => {
  it("says so when the button was pressed twice", async () => {
    addDaysOff.mockRejectedValue(new ProjectQueryError("addDaysOff: duplicate key", "23505"));
    const form = new FormData();
    form.set("first", "2027-02-20");
    form.set("last", "2027-02-21");
    expect(await addDaysOffAction(null, form)).toMatchObject({ ok: false, message: ON_THE_LIST });
  });
});
