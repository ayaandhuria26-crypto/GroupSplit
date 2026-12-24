import { describe, expect, it } from "vitest";
import { DEFAULT_AFTER_SIGN_IN, firstParam, safeNextPath, withNext } from "./redirects";

describe("safeNextPath", () => {
  it.each([
    ["/projects", "/projects"],
    ["/projects/abc?tab=tasks", "/projects/abc?tab=tasks"],
    ["/join/ABCD-1234#top", "/join/ABCD-1234#top"],
    ["  /connectors ", "/connectors"],
  ])("keeps same-site path %j", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });

  it.each([
    null,
    undefined,
    "",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/.//evil.example",
    "/a/..//evil.example",
    "\\\\evil.example",
    "javascript:alert(1)",
    "projects",
    "/\tevil",
    "/\r\nSet-Cookie:x",
  ])("falls back for unsafe value %j", (input) => {
    expect(safeNextPath(input)).toBe(DEFAULT_AFTER_SIGN_IN);
  });

  it("uses a custom fallback", () => {
    expect(safeNextPath("//evil.example", "/connectors")).toBe("/connectors");
  });

  it("normalizes dot segments without leaving the site", () => {
    expect(safeNextPath("/../../etc")).toBe("/etc");
  });
});

describe("withNext", () => {
  it("omits next when it is the default", () => {
    expect(withNext("/signin", undefined)).toBe("/signin");
    expect(withNext("/signin", DEFAULT_AFTER_SIGN_IN)).toBe("/signin");
  });

  it("encodes a custom next", () => {
    expect(withNext("/signin", "/join/AB12-CD34")).toBe("/signin?next=%2Fjoin%2FAB12-CD34");
  });

  it("drops an unsafe next", () => {
    expect(withNext("/signin", "https://evil.example")).toBe("/signin");
  });
});

describe("firstParam", () => {
  it("takes the first of repeated values", () => {
    expect(firstParam(["/a", "/b"])).toBe("/a");
    expect(firstParam("/a")).toBe("/a");
    expect(firstParam(undefined)).toBeUndefined();
  });
});
