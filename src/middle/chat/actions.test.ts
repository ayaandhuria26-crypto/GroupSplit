import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectQueryError } from "@/backend/projects/queries";
import { EMPTY_MESSAGE, LONG_MESSAGE, MESSAGE_MAX, TASK_GONE } from "./messages";

const { addMessage, findTask, notify } = vi.hoisted(() => ({ addMessage: vi.fn(), findTask: vi.fn(), notify: vi.fn() }));

const MESSAGE = "11111111-1111-4111-8111-111111111111";
const TASK = "22222222-2222-4222-8222-222222222222";
const members = [
  { userId: "maya", name: "Maya Lopez" },
  { userId: "leo", name: "Leo Park" },
];

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/middle/projects/change", async (original) => ({
  ...(await original<object>()),
  changeProject: (_form: FormData, change: (context: object) => Promise<string | null>) =>
    change({ supabase: {}, project: { id: "p1", members }, userId: "maya" }),
}));
vi.mock("@/backend/chat/queries", () => ({ addMessage, deleteMessage: vi.fn(), markSeen: vi.fn() }));
vi.mock("@/backend/tasks/queries", () => ({ findTask }));
vi.mock("@/middle/push/notify", () => ({ notify }));

const { sendMessageAction } = await import("./actions");

function send(fields: Record<string, string>) {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return sendMessageAction(null, form);
}

beforeEach(() => vi.resetAllMocks());

describe("sending a message", () => {
  it("saves it and tells the person it calls by name", async () => {
    expect(await send({ body: "  @Leo look\r\nhere " })).toMatchObject({ ok: true });
    expect(addMessage).toHaveBeenCalledWith({}, { id: undefined, projectId: "p1", taskId: null, senderId: "maya", body: "@Leo look\nhere" });
    expect(notify).toHaveBeenCalledWith(["leo"], { title: "Maya mentioned you", body: "@Leo look here", url: "/projects/p1/chat" });
  });

  it("never sends one twice when somebody tries again", async () => {
    await send({ body: "@Leo look", messageId: MESSAGE });
    expect(addMessage).toHaveBeenLastCalledWith({}, expect.objectContaining({ id: MESSAGE }));

    addMessage.mockRejectedValue(new ProjectQueryError("addMessage: duplicate key", "23505"));
    expect(await send({ body: "@Leo look", messageId: MESSAGE })).toMatchObject({ ok: true });
    expect(notify).toHaveBeenCalledOnce();
  });

  it("ignores an id that isn't one", async () => {
    await send({ body: "Hi", messageId: "1; drop table" });
    expect(addMessage).toHaveBeenCalledWith({}, expect.objectContaining({ id: undefined }));
  });

  it("says what is wrong and gives the text back", async () => {
    const long = "x".repeat(MESSAGE_MAX + 1);
    expect(await send({ body: " \n " })).toMatchObject({ ok: false, message: EMPTY_MESSAGE });
    expect(await send({ body: long })).toMatchObject({ ok: false, message: LONG_MESSAGE, body: long });
    expect(await send({ body: "Hi", taskId: TASK })).toMatchObject({ ok: false, message: TASK_GONE, body: "Hi" });
    expect(addMessage).not.toHaveBeenCalled();
  });
});
