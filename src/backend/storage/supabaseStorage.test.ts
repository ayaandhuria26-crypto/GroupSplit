import { expect, it, vi } from "vitest";
import { createSupabaseAdminClient } from "../supabase/admin";
import { supabaseStorage } from "./supabaseStorage";

vi.mock("server-only", () => ({}));
vi.mock("../supabase/admin");

it("keeps the name of a file the way people wrote it", async () => {
  const signedUrl = "https://abc.supabase.co/storage/v1/object/sign/project-files/a.pdf?token=secret";
  const createSignedUrl = vi.fn().mockResolvedValue({ data: { signedUrl }, error: null });
  vi.mocked(createSupabaseAdminClient).mockReturnValue({ storage: { from: () => ({ createSignedUrl }) } } as never);

  const fileName = "Pam’s essay (final) & résumé.pdf";
  const url = new URL(await supabaseStorage.createDownloadUrl("a.pdf", { fileName, expiresInSeconds: 60 }));
  expect(url.searchParams.get("download")).toBe(fileName);
  expect(url.searchParams.get("token")).toBe("secret");
  expect(await supabaseStorage.createDownloadUrl("a.pdf", { fileName: null, expiresInSeconds: 60 })).toBe(signedUrl);
});
