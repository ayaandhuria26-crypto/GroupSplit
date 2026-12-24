import { encode } from "uqr";
import { describe, expect, it } from "vitest";
import { QUIET_ZONE, qrPath } from "./qr";

const LINK = "https://groupsplit.example/join/7F3A-09BC";

// Reads the drawing back into rows of dark and light squares.
function squares({ size, path }: ReturnType<typeof qrPath>): boolean[][] {
  const grid = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  for (const [, x, y] of path.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) grid[Number(y)][Number(x)] = true;
  return grid;
}

describe("qrPath", () => {
  it("draws exactly the squares the encoder made for the link", () => {
    const expected = encode(LINK, { ecc: "L", boostEcc: true, border: QUIET_ZONE }).data;
    expect(squares(qrPath(LINK))).toEqual(expected);
  });

  it("keeps a white edge of four squares on every side", () => {
    const grid = squares(qrPath(LINK));
    const last = grid.length - QUIET_ZONE;
    const dark = grid.flatMap((row, y) => row.flatMap((on, x) => (on ? [{ x, y }] : [])));

    expect(dark.every(({ x, y }) => Math.min(x, y) >= QUIET_ZONE && Math.max(x, y) < last)).toBe(true);
    // The corner square sits right against that edge, so it isn't wider than needed.
    expect(grid[QUIET_ZONE][QUIET_ZONE]).toBe(true);
  });

  it("gives every code its own picture", () => {
    expect(qrPath(LINK).path).not.toBe(qrPath(LINK.replace("7F3A", "7F3B")).path);
  });
});
