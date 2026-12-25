import { describe, expect, it } from "vitest";
import type { ProjectDetail } from "@/backend/projects/queries";
import { demoFileId } from "@/middle/demo/fileIds";
import { buildOverview } from "./buildOverview";
import { task } from "./testData";

const now = new Date("2027-01-10T17:00:00Z");

const project: ProjectDetail = {
  id: "p1",
  name: "Poster",
  className: null,
  dueDate: "2027-01-08",
  status: "active",
  inviteCode: "AAAA-1111",
  createdBy: "me",
  createdAt: "2027-01-04T15:00:00Z",
  members: [{ id: "row-1", userId: "me", name: "Maya", role: "creator", joinedAt: "2026-12-01T12:00:00Z" }],
  tasks: [task({ id: "a", ownerId: null })],
  files: [{ id: "f1", externalId: "doc-1", title: "Script", mimeType: "application/vnd.google-apps.document" }],
};

const openGap = new Map([["f1", { lastCheckedAt: null, openGapReason: "file_unavailable", gaps: [] }]]);
const change = { id: 1, actorId: "me", action: "task_deleted", details: { title: "Intro" }, at: "2027-01-09T17:00:00Z" };

function build(overrides: Partial<Parameters<typeof buildOverview>[0]> = {}) {
  return buildOverview({ project, tracking: openGap, changes: [change], viewerId: "me", now, ...overrides });
}

describe("buildOverview", () => {
  it("puts the pieces together", () => {
    const overview = build();
    expect(overview.attention.map((item) => item.title)).toEqual([
      "Check “Script”",
      "1 task still needs someone",
      "1 task is waiting for you to agree",
    ]);
    expect(overview.changes).toEqual([{ id: 1, text: "You deleted “Intro”.", day: "2027-01-09" }]);
    expect(overview.files[0].openUrl).toBe("https://docs.google.com/document/d/doc-1/edit");
  });

  it("has no address for a file of a demo", () => {
    const files = [{ ...project.files[0], externalId: demoFileId("286fdbec-4f90-4160-97ff-58e13907319c") }];
    expect(build({ project: { ...project, files } }).files[0]).toMatchObject({ title: "Script", openUrl: null });
  });

  it("asks nothing of a project that was handed in or archived", () => {
    expect(build({ project: { ...project, status: "submitted" } }).attention).toEqual([]);
    expect(build({ project: { ...project, status: "archived" } }).attention).toEqual([]);
  });

  it("still shows the rest when tracking or the changes couldn't be loaded", () => {
    const overview = build({ tracking: null, changes: null });
    expect(overview).toMatchObject({ trackingKnown: false, changes: null, counts: { total: 1 } });
    expect(overview.attention.map((item) => item.title)).not.toContain("Check “Script”");
  });
});
