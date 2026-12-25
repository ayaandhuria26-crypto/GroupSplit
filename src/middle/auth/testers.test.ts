import { afterEach, describe, expect, it, vi } from "vitest";
import { isTester } from "./testers";

vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllEnvs());

const online = (testers: string) => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("TESTERS", testers);
};

describe("isTester", () => {
  it("lets in the addresses on the list, however they are written down", () => {
    online("Maya@Example.com, leo@example.com;\n sam@example.com");
    expect(isTester("maya@example.com")).toBe(true);
    expect(isTester("LEO@example.com")).toBe(true);
    expect(isTester("sam@example.com")).toBe(true);
  });

  it("lets in nobody else, and not a part of an address either", () => {
    online("maya@example.com");
    expect(isTester("zoe@example.com")).toBe(false);
    expect(isTester("aya@example.com")).toBe(false);
    expect(isTester(null)).toBe(false);
  });

  it("lets in nobody online while there is no list", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    online("");
    expect(isTester("maya@example.com")).toBe(false);
  });

  it("lets in everyone once the list says so, and on a laptop without a list", () => {
    online("everyone");
    expect(isTester("zoe@example.com")).toBe(true);

    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("TESTERS", "");
    expect(isTester("zoe@example.com")).toBe(true);
  });
});
