import { describe, expect, it } from "vitest";
import { demoFileId, isDemoFileId } from "./fileIds";

describe("isDemoFileId", () => {
  it("knows the ids that demo files get", () => {
    expect(isDemoFileId(demoFileId("286fdbec-4f90-4160-97ff-58e13907319c"))).toBe(true);
  });

  it("leaves real files alone, also when their id happens to start the same way", () => {
    expect(isDemoFileId("1AbCdEfGhIjKlMnOpQrStUvWxYz_0123456789-abcd0")).toBe(false);
    expect(isDemoFileId("demo-CdEfGhIjKlMnOpQrStUvWxYz_0123456789-abc")).toBe(false);
    expect(isDemoFileId("286fdbec-4f90-4160-97ff-58e13907319c")).toBe(false);
  });
});
