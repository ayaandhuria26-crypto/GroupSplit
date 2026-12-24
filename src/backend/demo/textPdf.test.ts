import { describe, expect, it } from "vitest";
import { textPdf } from "./textPdf";

const read = (pdf: Uint8Array) => new TextDecoder().decode(pdf);

const pageCount = (file: string) => file.match(/\/Type \/Page /g)?.length;

// The lines as they stand on the pages, back from hex to letters.
function linesOf(file: string): string[] {
  return [...file.matchAll(/<([0-9a-f]+)> Tj/g)].map(([, hex]) => Buffer.from(hex, "hex").toString("latin1"));
}

const long = Array.from({ length: 60 }, (_, i) => `Paragraph ${i + 1}. ${"The wind carried the dry soil away. ".repeat(6)}`);

describe("textPdf", () => {
  it.each([
    ["one page", "Rain stopped falling in 1931."],
    ["several pages", long.join("\n")],
    ["no text at all", ""],
  ])("says where every object starts: %s", (_, text) => {
    const file = read(textPdf("The Dust Bowl", text));

    const tableStart = Number(file.match(/startxref\n(\d+)\n%%EOF\n$/)?.[1]);
    const [header, count, first, ...rows] = file.slice(tableStart, file.indexOf("trailer")).trimEnd().split(/ ?\n/);
    expect([header, count, first]).toEqual(["xref", `0 ${rows.length + 1}`, "0000000000 65535 f"]);
    expect(file).toContain(`/Size ${rows.length + 1} /Root 1 0 R`);

    rows.forEach((row, i) => {
      expect(row).toMatch(/^\d{10} 00000 n$/);
      expect(file.slice(Number(row.slice(0, 10))).startsWith(`${i + 1} 0 obj\n`)).toBe(true);
    });
  });

  it("gives the right length for every page's drawing", () => {
    const file = read(textPdf("The Dust Bowl", long.join("\n")));
    const streams = [...file.matchAll(/\/Length (\d+) >>\nstream\n/g)];

    expect(streams).toHaveLength(pageCount(file)!);
    for (const stream of streams) {
      const end = stream.index + stream[0].length + Number(stream[1]);
      expect(file.slice(end, end + 17)).toBe("\nendstream\nendobj");
    }
  });

  it("uses one page for a short text and as many as needed for a long one", () => {
    expect(pageCount(read(textPdf("Short", "One line.")))).toBe(1);

    const file = read(textPdf("Long", long.join("\n")));
    // 60 paragraphs of 3 lines and a gap, about 11 of them on a page.
    expect(pageCount(file)).toBe(6);
    expect(file).toContain("/Count 6 /Kids [6 0 R 8 0 R 10 0 R 12 0 R 14 0 R 16 0 R]");
  });

  it("keeps every word, in order", () => {
    const words = linesOf(read(textPdf("The Dust Bowl", long.join("\n")))).join(" ");
    expect(words).toBe(`The Dust Bowl ${long.map((paragraph) => paragraph.trim()).join(" ")}`);
  });

  it("gets curly quotes, dashes and accents right", () => {
    // Their numbers in Windows-1252, which is what the font goes by.
    expect(read(textPdf("T", "“’”–—…é€"))).toContain("<939294969785e980> Tj");
  });

  it("puts a question mark for letters the font doesn't have", () => {
    expect(linesOf(read(textPdf("T", "Dust 🌪 bowl 土")))).toEqual(["T", "Dust ? bowl ?"]);
  });

  it("breaks a word that is longer than the line", () => {
    const [, ...lines] = linesOf(read(textPdf("T", `See ${"W".repeat(100)} there`)));
    // 45 of the widest letters fit next to each other.
    expect(lines).toEqual(["See", "W".repeat(45), "W".repeat(45), `${"W".repeat(10)} there`]);
  });

  it("starts a new line for every paragraph", () => {
    expect(linesOf(read(textPdf("T", "One\n\n  Two  \nThree")))).toEqual(["T", "One", "Two", "Three"]);
  });
});
