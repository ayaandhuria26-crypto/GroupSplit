import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSupabaseAdminClient } from "../supabase/admin";
import { deleteAuthUser, deleteProjects, forgetEditorEmail } from "./deletion";

vi.mock("../supabase/admin");

const deleteUser = vi.fn();
const from = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(createSupabaseAdminClient).mockReturnValue({ from, auth: { admin: { deleteUser } } } as never);
});

describe("deleteAuthUser", () => {
  it("deletes the account", async () => {
    deleteUser.mockResolvedValue({ error: null });
    await expect(deleteAuthUser("maya-id")).resolves.toBeUndefined();
    expect(deleteUser).toHaveBeenCalledWith("maya-id");
  });

  it("counts an account that is already gone as deleted", async () => {
    deleteUser.mockResolvedValue({ error: { code: "user_not_found", message: "User not found", status: 404 } });
    await expect(deleteAuthUser("maya-id")).resolves.toBeUndefined();
  });

  it.each([
    { code: "unexpected_failure", message: "Database error deleting user", status: 500 },
    // A wrong address also answers 404, and must not look like success.
    { code: undefined, message: "Not found", status: 404 },
  ])("fails on $status $message", async (error) => {
    deleteUser.mockResolvedValue({ error });
    await expect(deleteAuthUser("maya-id")).rejects.toThrow(error.message);
  });
});

describe("deleteProjects", () => {
  it("doesn't touch the database when there are none", async () => {
    await deleteProjects([]);
    expect(createSupabaseAdminClient).not.toHaveBeenCalled();
  });

  it("deletes only the projects it was given", async () => {
    const only = vi.fn().mockResolvedValue({ error: null });
    from.mockReturnValue({ delete: () => ({ in: only }) });
    await deleteProjects(["p1", "p2"]);
    expect(from).toHaveBeenCalledWith("projects");
    expect(only).toHaveBeenCalledWith("id", ["p1", "p2"]);
  });
});

describe("forgetEditorEmail", () => {
  it("empties the saved address, which is always in small letters", async () => {
    const where = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn().mockReturnValue({ eq: where });
    from.mockReturnValue({ update });

    await forgetEditorEmail("Maya@Mail.test");
    expect(update).toHaveBeenCalledWith({ external_editor_email: null });
    expect(where).toHaveBeenCalledWith("external_editor_email", "maya@mail.test");
  });
});
