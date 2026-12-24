import { describe, expect, it, vi } from "vitest";
import { readAll } from "./queries";

describe("readAll", () => {
  // Stands in for a table that hands out at most `max` rows per request.
  const table = (size: number, max: number) =>
    vi.fn(async (from: number, to: number) => {
      const rows = Array.from({ length: size }, (_, index) => index);
      return { data: rows.slice(from, Math.min(to + 1, from + max)), error: null };
    });

  it.each([
    [0, 1000],
    [1, 1000],
    [1000, 1000],
    [2501, 1000],
    // A server set to a lower limit than we ask for.
    [2501, 400],
  ])("reads all %i rows when the server sends up to %i at a time", async (size, max) => {
    const rows = await readAll(table(size, max));
    expect(rows).toEqual(Array.from({ length: size }, (_, index) => index));
  });

  it("fails instead of returning half of the rows", async () => {
    const page = vi
      .fn()
      .mockResolvedValueOnce({ data: [1, 2], error: null })
      .mockResolvedValueOnce({ data: null, error: { message: "timeout" } });
    await expect(readAll(page)).rejects.toThrow("timeout");
  });
});
