import { afterEach, describe, expect, it, vi } from "vitest";
import { isDemoOn, isDemoPassword } from "./password";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("the demo password", () => {
  it("lets in the right password only", () => {
    vi.stubEnv("DEMO_PASSWORD", "three-hot-streets");
    expect(isDemoOn()).toBe(true);
    expect(isDemoPassword("three-hot-streets")).toBe(true);
    // Copied from a message, with a space at the end.
    expect(isDemoPassword(" three-hot-streets ")).toBe(true);
    for (const wrong of ["", "three-hot-street", "three-hot-streets2", "Three-Hot-Streets"]) {
      expect(isDemoPassword(wrong)).toBe(false);
    }
  });

  it.each([undefined, "", "   "])("is off without a password (%j)", (value) => {
    vi.stubEnv("DEMO_PASSWORD", value);
    expect(isDemoOn()).toBe(false);
    expect(isDemoPassword("")).toBe(false);
    expect(isDemoPassword("undefined")).toBe(false);
  });

  it("stays off with a password that is easy to guess, and says so in the log", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("DEMO_PASSWORD", "demo2027");
    expect(isDemoOn()).toBe(false);
    expect(isDemoPassword("demo2027")).toBe(false);
    expect(log.mock.calls.flat().join(" ")).toContain("DEMO_PASSWORD");
    expect(log.mock.calls.flat().join(" ")).not.toContain("demo2027");
  });
});
