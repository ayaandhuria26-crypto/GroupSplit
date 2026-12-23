import { describe, expect, it } from "vitest";
import { checkUpload, MAX_FILE_BYTES } from "./limits";

describe("checkUpload", () => {
  it("accepts normal project files", () => {
    expect(checkUpload({ size: 1000, type: "image/jpeg" })).toBeNull();
    expect(checkUpload({ size: MAX_FILE_BYTES, type: "application/pdf" })).toBeNull();
  });

  it("refuses empty, oversized and scriptable files", () => {
    expect(checkUpload({ size: 0, type: "image/jpeg" })).toBe("empty");
    expect(checkUpload({ size: MAX_FILE_BYTES + 1, type: "image/jpeg" })).toBe("too_large");
    expect(checkUpload({ size: 10, type: "image/svg+xml" })).toBe("unsupported_type");
    expect(checkUpload({ size: 10, type: "text/html" })).toBe("unsupported_type");
  });
});
