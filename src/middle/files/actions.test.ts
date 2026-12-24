import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteLinkedFile, findLinkedFile, findProjectAccess, hasTrackedHistory } from "@/backend/files/queries";
import type { ProjectStatus } from "@/backend/projects/queries";
import { requireUser } from "@/middle/auth/session";
import { linkPickedFiles, makeLinkedFile, startPickerSession, unlinkFile } from "./actions";
import { googleAccess, linkFiles, makeFile } from "./linking";

// redirect() works by throwing, so the tests read where it was going.
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/backend/files/queries");
vi.mock("@/backend/google/pickerConfig", () => ({ pickerConfig: () => ({ apiKey: "key", appId: "1" }) }));
vi.mock("@/backend/supabase/admin", () => ({ createSupabaseAdminClient: vi.fn() }));
vi.mock("@/backend/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@/middle/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/middle/snapshots/runner", () => ({ runSnapshotJob: vi.fn() }));
vi.mock("./linking", async (original) => ({
  ...(await original<object>()),
  googleAccess: vi.fn(),
  linkFiles: vi.fn(),
  makeFile: vi.fn(),
}));

const PROJECT = "5e8b1c1e-3f1d-4d4f-9a53-0f3a1f0b9c11";
const LINK = "0c0e5d5a-93f0-4f0e-8a4b-6a1f3f7f1a22";
const PICKED = ["drive-file-id-1"];

function projectIs(status: ProjectStatus, { isMember = true, isDemo = false } = {}) {
  vi.mocked(findProjectAccess).mockResolvedValue({
    projectId: PROJECT,
    projectName: "Rivers",
    status,
    isMember,
    isCreator: isMember,
    memberIds: ["sam"],
    isDemo,
  });
}

function unlink() {
  const form = new FormData();
  form.set("projectId", PROJECT);
  form.set("linkId", LINK);
  return unlinkFile(form);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "sam" } as Awaited<ReturnType<typeof requireUser>>);
  vi.mocked(googleAccess).mockResolvedValue({ ok: true, accessToken: "token" });
  vi.mocked(linkFiles).mockResolvedValue({ ok: true, files: [{ id: PICKED[0], title: "Essay", problem: null }] });
  vi.mocked(makeFile).mockResolvedValue({ outcome: "linked", file: { id: "new", title: "Essay", openUrl: "" } });
  vi.mocked(findLinkedFile).mockResolvedValue({ id: LINK, linkedBy: "sam" });
  vi.mocked(hasTrackedHistory).mockResolvedValue(false);
});

describe("in an open project", () => {
  it("everything works", async () => {
    projectIs("active");
    expect(await startPickerSession(PROJECT)).toMatchObject({ ok: true, accessToken: "token" });
    expect(await linkPickedFiles(PROJECT, PICKED)).toMatchObject({ ok: true });
    expect(await makeLinkedFile(PROJECT, "document", "Essay")).toMatchObject({ outcome: "linked" });
    await expect(unlink()).rejects.toThrow(`redirect /projects/${PROJECT}/files?unlinked=1`);
    expect(deleteLinkedFile).toHaveBeenCalledOnce();
  });

  it("nothing works for someone who isn't in the group", async () => {
    projectIs("active", { isMember: false });
    expect(await startPickerSession(PROJECT)).toMatchObject({ ok: false, problem: "not_member" });
    expect(await linkPickedFiles(PROJECT, PICKED)).toMatchObject({ ok: false, problem: "not_member" });
    expect(await makeLinkedFile(PROJECT, "document", "Essay")).toMatchObject({ problem: "not_member" });
    await expect(unlink()).rejects.toThrow("redirect /projects");
    nothingChanged();
  });
});

describe.each([
  { status: "submitted" as const, isDemo: false, problem: "turned_in", says: /turned this project in.*take it back/ },
  { status: "archived" as const, isDemo: false, problem: "archived", says: /is archived/ },
  { status: "active" as const, isDemo: true, problem: "demo", says: /is a made-up project/ },
  // Taking it back wouldn't help, so it doesn't say that.
  { status: "submitted" as const, isDemo: true, problem: "demo", says: /is a made-up project/ },
])("when a project is $status and isDemo is $isDemo", ({ status, isDemo, problem, says }) => {
  const refused = { problem, message: expect.stringMatching(says) };

  beforeEach(() => projectIs(status, { isDemo }));

  it("gives nobody the key to their Google files", async () => {
    expect(await startPickerSession(PROJECT)).toEqual({ ok: false, ...refused });
    expect(googleAccess).not.toHaveBeenCalled();
  });

  it("links and makes no file", async () => {
    expect(await linkPickedFiles(PROJECT, PICKED)).toEqual({ ok: false, ...refused });
    expect(await makeLinkedFile(PROJECT, "document", "Essay")).toEqual({ outcome: "not_made", ...refused });
    nothingChanged();
  });

  it("unlinks no file, not even for the person who started the project", async () => {
    await expect(unlink()).rejects.toThrow(`redirect /projects/${PROJECT}/files?unlink_error=${problem}`);
    nothingChanged();
  });
});

function nothingChanged() {
  expect(linkFiles).not.toHaveBeenCalled();
  expect(makeFile).not.toHaveBeenCalled();
  expect(deleteLinkedFile).not.toHaveBeenCalled();
}
