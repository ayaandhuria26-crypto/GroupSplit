import { beforeEach, describe, expect, it, vi } from "vitest";

const backend = vi.hoisted(() => ({ storeFile: vi.fn(async () => "stored-1"), removeStoredFile: vi.fn(), addUpload: vi.fn() }));

vi.mock("@/middle/projects/change", async (original) => ({
  ...(await original<object>()),
  changeProject: (_form: FormData, change: (context: object) => Promise<string | null>) =>
    change({ supabase: {}, project: { id: "p1", members: [] }, userId: "maya" }),
}));
vi.mock("@/backend/files/queries", () => ({ findProjectAccess: async () => ({ isDemo: false }) }));
vi.mock("@/backend/storage/files", async (original) => ({ ...(await original<object>()), ...backend }));
vi.mock("@/backend/uploads/queries", () => ({ addUpload: backend.addUpload, listUploads: async () => [] }));

const { uploadAction } = await import("./actions");

// The start of a photo, with the details a phone writes into it.
const photo = (details: string) => new Uint8Array(Buffer.from(`ffd8ffe1${details}ffda`, "hex"));

const upload = (type: string, body: Uint8Array<ArrayBuffer>) => {
  const form = new FormData();
  form.set("file", new File([body], "poster.jpg", { type }));
  form.set("about", "The poster we made");
  return uploadAction(null, form);
};

beforeEach(() => vi.clearAllMocks());

describe("uploading a photo", () => {
  it("keeps one that doesn't say where it was taken", async () => {
    // Which way up it is.
    expect(await upload("image/jpeg", photo("4d4d002a00000008000101120003000000010006"))).toMatchObject({ ok: true });
    expect(backend.addUpload).toHaveBeenCalledWith(expect.objectContaining({ title: "poster", storedFileId: "stored-1" }));
  });

  it.each([
    ["the way most phones write it", photo("4d4d002a000000080001882500040000000100000026")],
    ["the way other phones write it", photo("49492a0008000000010025880400010000002600")],
    ["as text", photo(Buffer.from('<x exif:GPSLatitude="38,53.8N"/>').toString("hex"))],
  ])("refuses one that says where it was taken, %s", async (_way, body) => {
    expect(await upload("image/jpeg", body)).toMatchObject({ ok: false, message: expect.stringContaining("where it was taken") });
    expect(backend.storeFile).not.toHaveBeenCalled();
  });
});
