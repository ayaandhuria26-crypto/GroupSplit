import { describe, expect, it } from "vitest";
import { decodeContent, encodeContent } from "./store";

describe("snapshot content", () => {
  it("survives the trip to Postgres and back", () => {
    const text = "Mitochondria 🧬 café\n".repeat(200);
    const stored = encodeContent(text);
    expect(stored).toMatch(/^\\x[0-9a-f]+$/);
    expect(stored.length).toBeLessThan(text.length);
    expect(decodeContent(stored)).toBe(text);
  });
});
