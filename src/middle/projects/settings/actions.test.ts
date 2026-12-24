import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProjectDetail, ProjectStatus } from "@/backend/projects/queries";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const MAYA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const LEO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const { state, backend } = vi.hoisted(() => ({
  state: { viewer: "", people: [] as string[], project: null as unknown },
  backend: {
    deleteProject: vi.fn(),
    deleteProjects: vi.fn(),
    listProjectFileIds: vi.fn(async () => [] as string[]),
    removeFromProject: vi.fn(),
    removeStoredFile: vi.fn(),
    allowBackIn: vi.fn(),
    replaceInviteCode: vi.fn(),
    updateProjectDetails: vi.fn(),
  },
}));

// redirect() works by throwing, so the tests read where it was going.
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/middle/auth/session", () => ({ requireUser: async () => ({ id: state.viewer, email: "" }) }));
vi.mock("@/backend/supabase/server", () => ({ createSupabaseServerClient: async () => ({}) }));
vi.mock("@/backend/supabase/admin", () => ({ createSupabaseAdminClient: () => ({}) }));
vi.mock("@/backend/storage/files", () => ({ removeStoredFile: backend.removeStoredFile }));
vi.mock("@/backend/account/deletion", () => ({ deleteProjects: backend.deleteProjects }));
vi.mock("@/backend/account/queries", () => ({
  listProjectPeople: async () => [{ id: PROJECT, name: "", classId: null, memberIds: state.people }],
}));
vi.mock("@/backend/projects/queries", async (original) => ({
  ...(await original<object>()),
  findProject: async () => state.project,
}));
vi.mock("@/backend/projects/settings", async (original) => ({ ...(await original<object>()), ...backend }));

const { deleteProjectAction, leaveProjectAction, newInviteCodeAction, removePersonAction, saveDetailsAction } =
  await import("./actions");

function signIn(viewer: string, people: string[], createdBy: string | null, status: ProjectStatus = "active") {
  state.viewer = viewer;
  state.people = people;
  state.project = {
    status,
    createdBy,
    members: people.map((userId) => ({ userId, joinedAt: "2027-01-10T15:00:00Z" })),
  } as Partial<ProjectDetail>;
}

function form(fields: Record<string, string> = {}): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries({ projectId: PROJECT, ...fields })) data.set(name, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("deleting a project", () => {
  const nothingDeleted = () => {
    expect(backend.deleteProject).not.toHaveBeenCalled();
    expect(backend.deleteProjects).not.toHaveBeenCalled();
    expect(backend.removeStoredFile).not.toHaveBeenCalled();
  };

  it("does nothing until DELETE is typed", async () => {
    signIn(MAYA, [MAYA, LEO], MAYA);
    expect(await deleteProjectAction({}, form({ confirm: "yes" }))).toHaveProperty("error");
    expect(await deleteProjectAction({}, form())).toHaveProperty("error");
    nothingDeleted();
  });

  it("refuses someone who didn't start it", async () => {
    signIn(LEO, [MAYA, LEO], MAYA);
    expect(await deleteProjectAction({}, form({ confirm: "DELETE" }))).toHaveProperty("error");
    nothingDeleted();
  });

  it("removes stored files before the project", async () => {
    signIn(MAYA, [MAYA, LEO], MAYA);
    backend.listProjectFileIds.mockResolvedValueOnce(["file-1", "file-2"]);
    await expect(deleteProjectAction({}, form({ confirm: "delete " }))).rejects.toThrow("redirect /projects?done=deleted");

    expect(backend.removeStoredFile.mock.calls).toEqual([["file-1"], ["file-2"]]);
    expect(backend.deleteProject).toHaveBeenCalledOnce();
    expect(backend.removeStoredFile.mock.invocationCallOrder[1]).toBeLessThan(
      backend.deleteProject.mock.invocationCallOrder[0],
    );
  });

  it("keeps the project when a stored file can't be removed", async () => {
    signIn(MAYA, [MAYA], MAYA);
    backend.listProjectFileIds.mockResolvedValueOnce(["file-1"]);
    backend.removeStoredFile.mockRejectedValueOnce(new Error("storage is down"));
    expect(await deleteProjectAction({}, form({ confirm: "DELETE" }))).toHaveProperty("error");
    expect(backend.deleteProject).not.toHaveBeenCalled();
  });

  it("lets the last person delete a project someone else started", async () => {
    signIn(LEO, [LEO], MAYA);
    await expect(deleteProjectAction({}, form({ confirm: "DELETE" }))).rejects.toThrow("redirect /projects?done=deleted");
    expect(backend.deleteProjects).toHaveBeenCalledWith([PROJECT]);
    expect(backend.deleteProject).not.toHaveBeenCalled();
  });

  it("is fine with a project that is already gone", async () => {
    signIn(MAYA, [], MAYA);
    state.project = null;
    await expect(deleteProjectAction({}, form({ confirm: "DELETE" }))).rejects.toThrow("redirect /projects?done=deleted");
    nothingDeleted();
  });
});

describe("leaving", () => {
  it("takes the person themselves out", async () => {
    signIn(LEO, [MAYA, LEO], MAYA);
    await expect(leaveProjectAction(form({ userId: MAYA }))).rejects.toThrow("redirect /projects?done=left");
    expect(backend.removeFromProject).toHaveBeenCalledWith({}, PROJECT, LEO);
  });

  it("isn't possible for the last person", async () => {
    signIn(LEO, [LEO], MAYA);
    await expect(leaveProjectAction(form())).rejects.toThrow("error=last_person");
    expect(backend.removeFromProject).not.toHaveBeenCalled();
  });
});

describe("removing someone", () => {
  it("never removes yourself or something that isn't a person", async () => {
    signIn(MAYA, [MAYA, LEO], MAYA);
    await expect(removePersonAction(form({ userId: MAYA }))).rejects.toThrow("error=not_allowed");
    await expect(removePersonAction(form({ userId: "leo" }))).rejects.toThrow("error=not_allowed");
    expect(backend.removeFromProject).not.toHaveBeenCalled();
  });

  it("removes a teammate", async () => {
    signIn(MAYA, [MAYA, LEO], MAYA);
    await expect(removePersonAction(form({ userId: LEO }))).rejects.toThrow("done=removed");
    expect(backend.removeFromProject).toHaveBeenCalledWith({}, PROJECT, LEO);
  });
});

describe("a project that is turned in or archived", () => {
  const DETAILS = { name: "Rivers", className: "", dueDate: "" };

  it("can be changed while it is open", async () => {
    signIn(MAYA, [MAYA, LEO], MAYA);
    expect(await saveDetailsAction({}, form(DETAILS))).toMatchObject({ saved: true });
    await expect(newInviteCodeAction(form())).rejects.toThrow("done=new_code");
  });

  it("says why its details stay the same, and keeps what was typed", async () => {
    signIn(MAYA, [MAYA, LEO], MAYA, "submitted");
    expect(await saveDetailsAction({}, form(DETAILS))).toEqual({
      error: expect.stringMatching(/turned in.*take it back/),
      values: DETAILS,
    });
    signIn(MAYA, [MAYA, LEO], MAYA, "archived");
    expect(await saveDetailsAction({}, form(DETAILS))).toMatchObject({ error: expect.stringMatching(/archived/) });
    expect(backend.updateProjectDetails).not.toHaveBeenCalled();
  });

  it("gets no new invite code", async () => {
    signIn(MAYA, [MAYA, LEO], MAYA, "submitted");
    await expect(newInviteCodeAction(form())).rejects.toThrow("error=turned_in");
    signIn(MAYA, [MAYA, LEO], MAYA, "archived");
    await expect(newInviteCodeAction(form())).rejects.toThrow("error=archived");
    expect(backend.replaceInviteCode).not.toHaveBeenCalled();
  });

  it("can still be left, and deleted with its PDFs", async () => {
    signIn(LEO, [MAYA, LEO], MAYA, "submitted");
    await expect(leaveProjectAction(form())).rejects.toThrow("redirect /projects?done=left");

    signIn(MAYA, [MAYA, LEO], MAYA, "submitted");
    backend.listProjectFileIds.mockResolvedValueOnce(["pdf-1"]);
    await expect(deleteProjectAction({}, form({ confirm: "DELETE" }))).rejects.toThrow("redirect /projects?done=deleted");
    expect(backend.removeStoredFile).toHaveBeenCalledWith("pdf-1");
    expect(backend.deleteProject).toHaveBeenCalledOnce();
  });
});
