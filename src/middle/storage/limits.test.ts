import { describe, expect, it } from "vitest";
import { checkUpload, extensionOf, isPicture, MAX_UPLOAD_BYTES, UPLOAD_TYPES } from "./limits";

const bytes = (text: string, size = text.length) => {
  const body = new Uint8Array(size);
  body.set(Array.from(text, (letter) => letter.charCodeAt(0)));
  return body;
};
const check = (type: string, start: string, size?: number) => checkUpload({ type, body: bytes(start, size) });

describe("checkUpload", () => {
  it("takes photos, PDFs, Word and PowerPoint", () => {
    expect(check("image/jpeg", "\u00ff\u00d8\u00ff\u00e0")).toBeNull();
    expect(check("image/png", "\u0089PNG\r\n")).toBeNull();
    expect(check("image/webp", "RIFF1234WEBP")).toBeNull();
    expect(check("application/pdf", "%PDF-1.7")).toBeNull();
    expect(check("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "PK\u0003\u0004")).toBeNull();
  });

  it("refuses a file that isn't what its name says", () => {
    expect(check("image/png", "<html><script>")).toBe("unsupported_type");
    expect(check("application/pdf", "MZ")).toBe("unsupported_type");
  });

  it("refuses types that can carry scripts, and unknown ones", () => {
    for (const type of ["text/html", "image/svg+xml", "application/x-msdownload", "", "toString"]) {
      expect(check(type, "%PDF")).toBe("unsupported_type");
    }
  });

  it("refuses empty and big files", () => {
    expect(check("application/pdf", "")).toBe("empty");
    expect(check("application/pdf", "%PDF", MAX_UPLOAD_BYTES)).toBeNull();
    expect(check("application/pdf", "%PDF", MAX_UPLOAD_BYTES + 1)).toBe("too_large");
  });
});

describe("extensionOf and isPicture", () => {
  it("knows every type that can be uploaded", () => {
    expect(UPLOAD_TYPES.map(extensionOf)).toEqual(["pdf", "jpg", "png", "webp", "docx", "pptx"]);
    expect(UPLOAD_TYPES.filter(isPicture)).toHaveLength(3);
  });
});
