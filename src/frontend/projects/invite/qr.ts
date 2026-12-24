import { encode } from "uqr";

// The white edge a phone needs around the code to find it.
export const QUIET_ZONE = 4;

// A QR code as one SVG path: each dark square is one unit wide.
export function qrPath(text: string): { size: number; path: string } {
  // The smallest code that fits has the biggest squares, which helps from the
  // back of a room. boostEcc then fills the spare room with error correction.
  const { size, data } = encode(text, { ecc: "L", boostEcc: true, border: QUIET_ZONE });

  let path = "";
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (data[y][x]) path += `M${x} ${y}h1v1h-1z`;
    }
  }
  return { size, path };
}
