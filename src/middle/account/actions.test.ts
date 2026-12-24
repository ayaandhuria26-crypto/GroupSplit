import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateProfileName } from "@/backend/account/queries";
import { requireUser } from "@/middle/auth/session";
import { deleteAccountAction, saveNameAction } from "./actions";
import { deleteAccount } from "./deleteAccount";
import { DELETION_FAILED } from "./deletion";

vi.mock("next/cache");
vi.mock("next/headers");
vi.mock("next/navigation");
vi.mock("@/backend/account/queries");
vi.mock("@/backend/supabase/server");
vi.mock("@/middle/auth/session");
vi.mock("./deleteAccount");

const MAYA = { id: "maya-id", email: "maya@mail.test" };

// The real redirect() stops the action by throwing, so the fake does too.
class Redirected extends Error {}

const deleteCookie = vi.fn();

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.mocked(requireUser).mockResolvedValue(MAYA);
  vi.mocked(redirect).mockImplementation((path) => {
    throw new Redirected(path);
  });
  vi.mocked(cookies).mockResolvedValue({
    getAll: () => ["sb-project-auth-token.0", "sb-project-auth-token.1", "gs_drive_skipped", "theme"].map((name) => ({ name })),
    delete: deleteCookie,
  } as never);
});

describe("saveNameAction", () => {
  it("saves the cleaned name for the signed-in person", async () => {
    await expect(saveNameAction({}, form({ name: "  Maya   Chen " }))).resolves.toEqual({ saved: true, name: "Maya Chen" });
    expect(updateProfileName).toHaveBeenCalledWith(undefined, MAYA.id, "Maya Chen");
  });

  it("saves nothing when the name can't be used, and keeps what was typed", async () => {
    const state = await saveNameAction({}, form({ name: " \u200b " }));
    expect(state).toMatchObject({ name: " \u200b ", error: expect.stringContaining("Type a name") });
    expect(updateProfileName).not.toHaveBeenCalled();
  });

  it("says so when the database is unreachable", async () => {
    vi.mocked(updateProfileName).mockRejectedValue(new Error("secret detail"));
    const state = await saveNameAction({}, form({ name: "Maya" }));
    expect(state.saved).toBeUndefined();
    expect(state.error).toContain("wasn’t saved");
    expect(state.error).not.toContain("secret detail");
  });
});

describe("deleteAccountAction", () => {
  it("sends a signed-out visitor to sign in and deletes nothing", async () => {
    vi.mocked(requireUser).mockRejectedValue(new Redirected("/signin"));
    await expect(deleteAccountAction({}, form({ confirm: "DELETE" }))).rejects.toThrow("/signin");
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it("deletes nothing without the typed word", async () => {
    for (const fields of [{}, { confirm: "" }, { confirm: "yes" }]) {
      const state = await deleteAccountAction({}, form(fields as Record<string, string>));
      expect(state.typo).toContain("Nothing has been deleted");
    }
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it("only ever deletes the signed-in person, whatever the form says", async () => {
    vi.mocked(deleteAccount).mockResolvedValue(null);
    await expect(deleteAccountAction({}, form({ confirm: "DELETE", id: "leo-id", userId: "leo-id" }))).rejects.toThrow();
    expect(deleteAccount).toHaveBeenCalledExactlyOnceWith(MAYA);
  });

  it("clears the session and lands on the goodbye page", async () => {
    vi.mocked(deleteAccount).mockResolvedValue(null);
    await expect(deleteAccountAction({}, form({ confirm: "delete " }))).rejects.toThrow("/settings/deleted");
    expect(deleteCookie.mock.calls.flat()).toEqual([
      "sb-project-auth-token.0",
      "sb-project-auth-token.1",
      "gs_drive_skipped",
    ]);
  });

  it.each(["drive", "files", "projects", "edits", "account"] as const)(
    "explains a failed %s step and keeps the person signed in",
    async (step) => {
      vi.mocked(deleteAccount).mockResolvedValue(step);
      await expect(deleteAccountAction({}, form({ confirm: "DELETE" }))).resolves.toEqual({ failure: DELETION_FAILED[step] });
      expect(deleteCookie).not.toHaveBeenCalled();
      expect(redirect).not.toHaveBeenCalled();
    },
  );
});
