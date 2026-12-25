import { beforeEach, describe, expect, it, vi } from "vitest";
import { insertFeedback } from "@/backend/feedback/queries";
import { getSessionUser } from "@/middle/auth/session";
import { sendFeedbackAction } from "./actions";
import { FEEDBACK_MAX } from "./limits";

vi.mock("@/backend/feedback/queries");
vi.mock("@/backend/supabase/server", () => ({ createSupabaseServerClient: async () => ({}) }));
vi.mock("@/middle/auth/session");

function send(body: string, page = "Tasks") {
  const form = new FormData();
  form.set("body", body);
  form.set("page", page);
  return sendFeedbackAction({}, form);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(getSessionUser).mockResolvedValue({ id: "maya", email: "maya@school.test" });
});

describe("sending feedback", () => {
  it("sends the words, and the page when there is one", async () => {
    expect(await send(" The button\r\ndoes nothing. ", "")).toEqual({ sent: true });
    expect(insertFeedback).toHaveBeenCalledWith({}, { body: "The button\ndoes nothing.", page: null });
  });

  it("keeps the text when it can’t be sent", async () => {
    const kept = { body: "The button does nothing.", page: "Tasks" };

    vi.mocked(insertFeedback).mockRejectedValue(new Error("offline"));
    expect(await send(kept.body)).toMatchObject({ ...kept, error: expect.stringContaining("didn’t send") });

    vi.mocked(getSessionUser).mockResolvedValue(null);
    expect(await send(kept.body)).toMatchObject({ ...kept, error: expect.stringContaining("signed out") });
  });

  it("counts a new line as one character, like the box does", async () => {
    expect(await send("x\r\n".repeat(FEEDBACK_MAX / 2))).toEqual({ sent: true });
    expect(await send("x".repeat(FEEDBACK_MAX + 1))).toHaveProperty("error");
    expect(await send("  \n ")).toHaveProperty("error");
  });
});
