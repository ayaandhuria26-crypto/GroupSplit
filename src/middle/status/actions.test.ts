import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Status } from "@/backend/status/queries";

const { state, backend, notify } = vi.hoisted(() => ({
  state: { statuses: [] as unknown[] },
  backend: { saveStatus: vi.fn(), clearStatus: vi.fn() },
  notify: vi.fn(),
}));

vi.mock("@/middle/projects/change", async (original) => ({
  ...(await original<object>()),
  changeProject: (_form: FormData, change: (context: object) => Promise<string | null>) =>
    change({
      supabase: {},
      project: { id: "p1", members: [{ userId: "maya", name: "Maya Chen" }, { userId: "leo", name: "Leo Park" }] },
      userId: "leo",
    }),
}));
vi.mock("@/middle/push/notify", () => ({ notify }));
vi.mock("@/backend/status/queries", () => ({ ...backend, listStatuses: async () => state.statuses }));

const { setStatusAction } = await import("./actions");

function sayStuck(note: string) {
  const form = new FormData();
  form.set("kind", "stuck");
  form.set("note", note);
  return setStatusAction(null, form);
}

const status = (userId: string, kind: Status["kind"]): Status => ({ userId, kind, note: null, untilDay: null });

beforeEach(() => vi.resetAllMocks());

describe("saying that you're stuck", () => {
  it("tells the others", async () => {
    state.statuses = [status("maya", "stuck"), status("leo", "busy")];
    expect(await sayStuck("The photos")).toMatchObject({ ok: true });
    expect(notify).toHaveBeenCalledWith(["maya"], expect.objectContaining({ title: "Leo is stuck", body: "The photos" }));
  });

  it("doesn't tell them again when only the note changes", async () => {
    state.statuses = [status("leo", "stuck")];
    expect(await sayStuck("The photos of the bees")).toMatchObject({ ok: true });
    expect(backend.saveStatus).toHaveBeenCalledWith({}, "p1", expect.objectContaining({ note: "The photos of the bees" }));
    expect(notify).not.toHaveBeenCalled();
  });
});
