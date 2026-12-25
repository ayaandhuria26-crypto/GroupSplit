import { beforeEach, describe, expect, it, vi } from "vitest";

const { answerNudges, addMessage } = vi.hoisted(() => ({ answerNudges: vi.fn(), addMessage: vi.fn() }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/middle/projects/change", async (original) => ({
  ...(await original<object>()),
  changeProject: (_form: FormData, change: (context: object) => Promise<string | null>) =>
    change({ supabase: {}, project: { id: "p1", members: [] }, userId: "leo" }),
}));
vi.mock("@/backend/nudges/queries", () => ({ answerNudges }));
vi.mock("@/backend/chat/queries", () => ({ addMessage }));

const { answerReminderAction } = await import("./actions");

const TASK = "11111111-1111-4111-8111-111111111111";

function answer(value: string) {
  const form = new FormData();
  form.set("taskId", TASK);
  form.set("answer", value);
  return answerReminderAction(null, form);
}

beforeEach(() => vi.resetAllMocks());

describe("answering a reminder", () => {
  it("only answers the ones of this project, and tells the group once", async () => {
    answerNudges.mockResolvedValue(2);
    expect(await answer("on_it")).toMatchObject({ ok: true });
    expect(answerNudges).toHaveBeenCalledWith({ projectId: "p1", taskId: TASK, userId: "leo" });
    expect(addMessage).toHaveBeenCalledOnce();
  });

  it("writes nothing when it was answered already", async () => {
    answerNudges.mockResolvedValue(0);
    expect(await answer("need_help")).toMatchObject({ ok: true });
    expect(addMessage).not.toHaveBeenCalled();
  });
});
