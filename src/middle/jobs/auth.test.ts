import { describe, expect, it } from "vitest";
import { isAuthorizedJob } from "./auth";

describe("isAuthorizedJob", () => {
  it("accepts only the exact secret", () => {
    expect(isAuthorizedJob("Bearer s3cret", "s3cret")).toBe(true);
    expect(isAuthorizedJob("Bearer wrong", "s3cret")).toBe(false);
    expect(isAuthorizedJob("s3cret", "s3cret")).toBe(false);
    expect(isAuthorizedJob(null, "s3cret")).toBe(false);
  });

  it("refuses everyone when no secret is configured", () => {
    expect(isAuthorizedJob("Bearer ", "")).toBe(false);
    expect(isAuthorizedJob("Bearer undefined", " ")).toBe(false);
  });
});
