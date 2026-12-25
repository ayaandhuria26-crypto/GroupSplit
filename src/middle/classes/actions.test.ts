import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectQueryError } from "@/backend/projects/queries";
import { NO_CODE, WRONG_CODE } from "./messages";

const joinClass = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/middle/projects/change", async (original) => ({
  ...(await original<object>()),
  changeProject: (_form: FormData, change: (context: object) => Promise<string | null>) =>
    change({ supabase: {}, project: { id: "p1", members: [] }, userId: "maya" }),
}));
vi.mock("@/backend/classes/queries", () => ({ joinClass }));

const { joinClassAction } = await import("./actions");

function join(code: string) {
  const form = new FormData();
  form.set("code", code);
  return joinClassAction(null, form);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("putting a project in a class", () => {
  it.each(["7F3A-09BC", " 7f3a 09bc ", "7f3a09bc", "7F3A–O9BC", "The code is 7F3A-09BC."])(
    "understands the code in %j",
    async (typed) => {
      expect(await join(typed)).toMatchObject({ ok: true });
      expect(joinClass).toHaveBeenCalledWith({}, "p1", "7F3A-09BC");
    },
  );

  it("says what a code looks like when this can't be one, and keeps it in the box", async () => {
    expect(await join("")).toMatchObject({ ok: false, message: NO_CODE });
    expect(await join("period 3")).toMatchObject({ ok: false, message: WRONG_CODE, typed: "period 3" });
    expect(joinClass).not.toHaveBeenCalled();
  });

  it("says when no class has that code", async () => {
    joinClass.mockRejectedValue(new ProjectQueryError("joinClass: Class not found", "P0002"));
    expect(await join("7f3a-09bc")).toMatchObject({ ok: false, message: expect.stringContaining("No class has that code") });
  });
});
