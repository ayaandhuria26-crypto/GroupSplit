import { beforeEach, describe, expect, it, vi } from "vitest";
import * as deletion from "@/backend/account/deletion";
import { forgetAddressesBefore, listOldDemoAccounts } from "@/backend/demo/accounts";
import { listDemoProjects } from "@/backend/demo/project";
import { listProjectFileIds } from "@/backend/projects/settings";
import { removeStoredFile } from "@/backend/storage/files";
import { PEOPLE } from "./story";
import { newAddresses } from "./addresses";
import { removeOldDemos, removeOldestDemo } from "./cleanUp";

vi.mock("@/backend/account/deletion");
vi.mock("@/backend/demo/accounts");
vi.mock("@/backend/demo/project");
vi.mock("@/backend/projects/settings");
vi.mock("@/backend/storage/files");

const now = new Date("2027-01-15T12:00:00Z");

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(listOldDemoAccounts).mockResolvedValue(["robin", "hannah"]);
  vi.mocked(listDemoProjects).mockResolvedValue(["hot-cities", "own-project"]);
  vi.mocked(listProjectFileIds).mockImplementation(async (id) => (id === "hot-cities" ? ["pdf-1", "pdf-2"] : []));
});

describe("removeOldDemos", () => {
  it("deletes the PDFs, projects and accounts of demos that are a day old", async () => {
    await removeOldDemos(now);

    expect(listOldDemoAccounts).toHaveBeenCalledWith(new Date("2027-01-14T12:00:00Z"), 40);
    expect(vi.mocked(removeStoredFile).mock.calls).toEqual([["pdf-1"], ["pdf-2"]]);
    expect(vi.mocked(deletion.deleteProjects).mock.calls.flat(2).sort()).toEqual(["hot-cities", "own-project"]);
    expect(vi.mocked(deletion.deleteAuthUser).mock.calls.map(([id]) => id)).toEqual(["robin", "hannah"]);
  });

  it("keeps a project while one of its PDFs can’t be deleted, and carries on with the rest", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(removeStoredFile).mockRejectedValue(new Error("storage is busy"));
    await removeOldDemos(now);

    expect(vi.mocked(deletion.deleteProjects).mock.calls).toEqual([[["own-project"]]]);
    expect(deletion.deleteAuthUser).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenCalledExactlyOnceWith("Part of a demo could not be deleted:", "storage is busy");
    log.mockRestore();
  });

  it("also looks for projects that were left over when no account is old", async () => {
    vi.mocked(listOldDemoAccounts).mockResolvedValue([]);
    vi.mocked(listDemoProjects).mockResolvedValue(["left-over"]);
    await removeOldDemos(now);
    expect(deletion.deleteProjects).toHaveBeenCalledWith(["left-over"]);
    expect(deletion.deleteAuthUser).not.toHaveBeenCalled();
  });

  it("only forgets addresses that no login can be using right now", async () => {
    await removeOldDemos(now);
    const [[limit]] = vi.mocked(forgetAddressesBefore).mock.calls;
    const madeAt = (moment: string) => newAddresses(PEOPLE, new Date(moment));

    expect(madeAt("2027-01-13T23:59:59Z").every((address) => address < limit)).toBe(true);
    expect(madeAt("2027-01-15T11:59:00Z").every((address) => address > limit)).toBe(true);
  });
});

describe("removeOldestDemo", () => {
  it("makes room by removing one demo that is older than two hours", async () => {
    expect(await removeOldestDemo(now)).toBe(true);
    expect(listOldDemoAccounts).toHaveBeenCalledWith(new Date("2027-01-15T10:00:00Z"), 4);
    expect(deletion.deleteProjects).toHaveBeenCalledTimes(2);
  });

  it("leaves demos alone that somebody may still be looking at", async () => {
    vi.mocked(listOldDemoAccounts).mockResolvedValue([]);
    vi.mocked(listDemoProjects).mockResolvedValue([]);
    expect(await removeOldestDemo(now)).toBe(false);
    expect(deletion.deleteAuthUser).not.toHaveBeenCalled();
  });
});
