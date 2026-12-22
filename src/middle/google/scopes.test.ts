import { describe, expect, it } from "vitest";
import { checkScopes } from "./driveConnection";

const DRIVE_FILE = "https://www.googleapis.com/auth/drive.file";

describe("checkScopes", () => {
  it("accepts drive.file alone or with identity scopes", () => {
    expect(checkScopes([DRIVE_FILE])).toBeNull();
    expect(checkScopes([DRIVE_FILE, "openid", "https://www.googleapis.com/auth/userinfo.email"])).toBeNull();
  });

  it("requires drive.file", () => {
    expect(checkScopes([])).toBe("missing_scope");
    expect(checkScopes(["openid", "email"])).toBe("missing_scope");
  });

  it("refuses anything broader", () => {
    expect(checkScopes([DRIVE_FILE, "https://www.googleapis.com/auth/drive"])).toBe("too_broad");
    expect(checkScopes([DRIVE_FILE, "https://www.googleapis.com/auth/drive.readonly"])).toBe("too_broad");
  });
});
