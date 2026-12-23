import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSupabaseAdminClient } from "../supabase/admin";
import { QuotaExceededError, storeFile } from "./files";
import { supabaseStorage } from "./supabaseStorage";

vi.mock("../supabase/admin");
vi.mock("./supabaseStorage", () => ({ supabaseStorage: { id: "supabase", put: vi.fn() } }));

const rpc = vi.fn();
const deleteEq = vi.fn();

const input = {
  userId: "alice",
  projectId: "project",
  body: new Uint8Array(10),
  contentType: "image/png",
  quotaBytes: 100,
};

beforeEach(() => {
  vi.resetAllMocks();
  rpc.mockResolvedValue({ data: "file-id", error: null });
  deleteEq.mockResolvedValue({ error: null });
  vi.mocked(createSupabaseAdminClient).mockReturnValue({
    rpc,
    from: () => ({ delete: () => ({ eq: deleteEq }) }),
  } as never);
});

describe("storeFile", () => {
  it("reserves the space, then uploads", async () => {
    await expect(storeFile(input)).resolves.toBe("file-id");
    expect(supabaseStorage.put).toHaveBeenCalledOnce();
  });

  it("uploads nothing when the quota is full", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(storeFile(input)).rejects.toThrow(QuotaExceededError);
    expect(supabaseStorage.put).not.toHaveBeenCalled();
  });

  it("gives the space back when the upload fails", async () => {
    vi.mocked(supabaseStorage.put).mockRejectedValue(new Error("network"));
    await expect(storeFile(input)).rejects.toThrow("network");
    expect(deleteEq).toHaveBeenCalledWith("id", "file-id");
  });
});
