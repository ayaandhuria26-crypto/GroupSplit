import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { removeStoredFile } from "@/backend/storage/files";
import { loadSubmission, takeBackSubmission, type Submission } from "@/backend/submission/store";
import { findTaskProject, type TaskProject } from "@/backend/tasks/queries";
import { lastMomentToTakeBack, takeBack } from "./takeBack";

vi.mock("@/backend/storage/files");
vi.mock("@/backend/submission/store");
vi.mock("@/backend/tasks/queries");

const supabase = {} as SupabaseClient;
const project: TaskProject = {
  id: "project",
  name: "Dust Bowl",
  status: "submitted",
  creatorId: "maya",
  dueDate: null,
  members: [
    { userId: "maya", name: "Maya" },
    { userId: "leo", name: "Leo" },
  ],
};

function turnedIn(submittedAt: Date) {
  const files = [{ storedFileId: "pdf-1" }, { storedFileId: null }, { storedFileId: "pdf-3" }];
  vi.mocked(loadSubmission).mockResolvedValue({ submittedAt: submittedAt.toISOString(), files } as unknown as Submission);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(findTaskProject).mockResolvedValue(project);
  vi.mocked(takeBackSubmission).mockResolvedValue(true);
  turnedIn(new Date());
});

describe("takeBack", () => {
  it("opens the project again and removes its PDFs, for anyone in the group", async () => {
    expect(await takeBack(supabase, "project", "leo")).toBeNull();
    expect(takeBackSubmission).toHaveBeenCalledWith("project", "leo");
    expect(vi.mocked(removeStoredFile).mock.calls.map(([id]) => id)).toEqual(["pdf-1", "pdf-3"]);
  });

  it("does nothing for someone who isn’t in the group", async () => {
    expect(await takeBack(supabase, "project", "zoe")).toContain("not in it any more");
    vi.mocked(findTaskProject).mockResolvedValue(null);
    expect(await takeBack(supabase, "project", "maya")).toContain("not in it any more");
    expect(loadSubmission).not.toHaveBeenCalled();
    expect(takeBackSubmission).not.toHaveBeenCalled();
  });

  it("keeps everything when the 30 days are over", async () => {
    turnedIn(new Date(Date.now() - 31 * 24 * 60 * 60 * 1000));
    vi.mocked(takeBackSubmission).mockResolvedValue(false);
    expect(await takeBack(supabase, "project", "maya")).toContain("That time is over");
    expect(removeStoredFile).not.toHaveBeenCalled();
  });

  it("notices that a teammate was faster", async () => {
    vi.mocked(takeBackSubmission).mockResolvedValue(false);
    expect(await takeBack(supabase, "project", "maya")).toBe("This project is open again already.");
    vi.mocked(findTaskProject).mockResolvedValue({ ...project, status: "active" });
    expect(await takeBack(supabase, "project", "maya")).toBe("This project is open again already.");
    expect(removeStoredFile).not.toHaveBeenCalled();
  });

  it("isn’t possible for an archived project", async () => {
    vi.mocked(findTaskProject).mockResolvedValue({ ...project, status: "archived" });
    expect(await takeBack(supabase, "project", "maya")).toContain("archived");
    expect(takeBackSubmission).not.toHaveBeenCalled();
  });
});

describe("lastMomentToTakeBack", () => {
  it("is 30 days later, to the minute", () => {
    expect(lastMomentToTakeBack("2027-01-15T20:30:00Z").toISOString()).toBe("2027-02-14T20:30:00.000Z");
  });
});
