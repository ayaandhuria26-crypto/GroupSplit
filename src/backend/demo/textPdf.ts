// A small PDF writer for the files of a demo project. They don't exist at
// Google, so there is nothing to export when the project is turned in.

// US Letter, in points (72 to an inch).
const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 72;

type Style = { font: "Regular" | "Bold"; size: number; lineHeight: number; spaceAfter: number };

const TITLE: Style = { font: "Bold", size: 20, lineHeight: 26, spaceAfter: 14 };
const BODY: Style = { font: "Regular", size: 11, lineHeight: 16, spaceAfter: 8 };

export function textPdf(title: string, text: string): Uint8Array {
  const pages = layOut(title, text);
  const firstPage = 6;

  // Objects point at each other by their number, which is their place in this list.
  return assemble([
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${firstPage + 2 * i} 0 R`).join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    `<< /Title <feff${unicodeHex(title)}> >>`,
    ...pages.flatMap((drawing, i) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
        `/Resources << /Font << /Regular 3 0 R /Bold 4 0 R >> >> /Contents ${firstPage + 2 * i + 1} 0 R >>`,
      `<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`,
    ]),
  ]);
}

// Goes down the page line by line. A new page starts when the next line doesn't fit.
function layOut(title: string, text: string): string[] {
  const pages: string[][] = [[]];
  let y = PAGE_HEIGHT - MARGIN;

  function write(paragraph: string, style: Style) {
    for (const line of wrap(paragraph, style)) {
      if (y - style.lineHeight < MARGIN) {
        pages.push([]);
        y = PAGE_HEIGHT - MARGIN;
      }
      y -= style.lineHeight;
      pages[pages.length - 1].push(`BT /${style.font} ${style.size} Tf ${MARGIN} ${y} Td <${hex(line)}> Tj ET`);
    }
    y -= style.spaceAfter;
  }

  write(title, TITLE);
  for (const paragraph of text.split("\n")) write(paragraph, BODY);
  return pages.map((lines) => lines.join("\n"));
}

function wrap(paragraph: string, style: Style): string[] {
  const lines: string[] = [];
  let rest = paragraph.replace(/\s+/g, " ").trim();

  while (rest) {
    let end = lettersThatFit(rest, style);
    // Break at a space, unless one word is longer than the whole line.
    if (end < rest.length && rest.lastIndexOf(" ", end) > 0) end = rest.lastIndexOf(" ", end);
    lines.push(rest.slice(0, end));
    rest = rest.slice(end).trimStart();
  }
  return lines;
}

// Helvetica's letters, by how wide they are in thousandths of the text size.
// Rounded up where that saves a row: a line may end early but never runs off the page.
const LETTERS_BY_WIDTH: [number, string][] = [
  [222, "'ijl‘’"],
  [278, " !,./:;I[\\]|ft"],
  [334, "()-`r{}“”"],
  [389, '*"•'],
  [500, "Jcksvxyz"],
  [611, "+<=>~FTZ"],
  [667, "&ABEKPSVXY"],
  [722, "CDHNRUw"],
  [778, "GOQ"],
  [833, "Mm"],
  [944, "%W"],
  [1015, "@—…™"],
];
const OTHER_WIDTH = 556;
const WIDTHS = new Map(LETTERS_BY_WIDTH.flatMap(([width, letters]) => [...letters].map((letter) => [letter, width])));

function lettersThatFit(text: string, { font, size }: Style): number {
  // Bold letters are about a tenth wider.
  const scale = (size / 1000) * (font === "Bold" ? 1.1 : 1);
  let width = 0;
  for (let i = 0; i < text.length; i++) {
    width += (WIDTHS.get(text[i]) ?? OTHER_WIDTH) * scale;
    if (width > PAGE_WIDTH - 2 * MARGIN) return i;
  }
  return text.length;
}

// PDF's own fonts know the 256 characters of Windows-1252. Most have the same
// number as in Unicode; these start at 0x80 (a space stands for "not used").
const FROM_0X80 = "€ ‚ƒ„…†‡ˆ‰Š‹Œ Ž  ‘’“”•–—˜™š›œ žŸ";

function characterCode(character: string): number {
  const unicode = character.codePointAt(0) ?? 0;
  if (unicode < 0x7f || (unicode >= 0xa0 && unicode <= 0xff)) return unicode;
  const place = FROM_0X80.indexOf(character);
  return place === -1 ? characterCode("?") : 0x80 + place;
}

// Text can be written as hex, so brackets and quotes need no special care and
// the file stays plain ASCII: one character is one byte.
function hex(text: string): string {
  return Array.from(text, (character) => characterCode(character).toString(16).padStart(2, "0")).join("");
}

// The title in the browser's tab is Unicode, unlike the text on the pages.
function unicodeHex(text: string): string {
  return Buffer.from(text, "utf16le").swap16().toString("hex");
}

// A PDF ends with a table that says at which byte each object starts.
function assemble(objects: string[]): Uint8Array {
  let file = "%PDF-1.4\n";
  const starts = objects.map((object, i) => {
    const start = file.length;
    file += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return start;
  });

  const tableStart = file.length;
  const rows = starts.map((start) => `${String(start).padStart(10, "0")} 00000 n \n`);
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${rows.join("")}`;
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${tableStart}\n%%EOF\n`;
  return new TextEncoder().encode(file);
}
