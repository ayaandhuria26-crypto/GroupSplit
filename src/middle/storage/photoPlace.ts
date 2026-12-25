import "server-only";

// How a photo says where it was taken: as entry 8825 of its details, with the
// bytes in one of two orders, or written out as text.
const MARKS = [Buffer.from("8825000400000001", "hex"), Buffer.from("2588040001000000", "hex"), Buffer.from("GPSLatitude")];

export function saysWhereItWasTaken(photo: Uint8Array): boolean {
  const bytes = Buffer.from(photo.buffer, photo.byteOffset, photo.byteLength);
  return MARKS.some((mark) => bytes.includes(mark));
}
