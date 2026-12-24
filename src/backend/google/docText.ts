// A Doc as the Docs API sends it, cut down to the parts that hold words.
export const DOC_TEXT_FIELDS =
  "tabs(childTabs,documentTab(body(content(paragraph(elements(textRun(content))),table)),footnotes))";

type Block = {
  paragraph?: { elements?: { textRun?: { content?: string } }[] };
  table?: { tableRows?: { tableCells?: { content?: Block[] }[] }[] };
};

type Tab = {
  documentTab?: { body?: { content?: Block[] }; footnotes?: Record<string, { content?: Block[] }> };
  childTabs?: Tab[];
};

export type GoogleDoc = { tabs?: Tab[] };

// Google puts this character where something that isn't text sits in a line.
const NOT_TEXT = /\uE907/g;

// Every word people wrote in a Doc: all its tabs, with tables and footnotes.
// Headers, footers and the table of contents Google makes by itself are left out.
export function docText(doc: GoogleDoc): string {
  return tabsText(doc.tabs).replace(NOT_TEXT, "").trimEnd();
}

function tabsText(tabs: Tab[] = []): string {
  return tabs.map((tab) => tabText(tab) + tabsText(tab.childTabs)).join("");
}

function tabText({ documentTab }: Tab): string {
  const footnotes = documentTab?.footnotes ?? {};
  // Always in the same order, or a note could look moved from one check to the next.
  const notes = Object.keys(footnotes)
    .sort()
    .map((id) => blocksText(footnotes[id].content));
  return blocksText(documentTab?.body?.content) + notes.join("");
}

// Google ends every paragraph with a line break, also inside table cells.
function blocksText(blocks: Block[] = []): string {
  return blocks
    .map(({ paragraph, table }) => {
      if (paragraph) return (paragraph.elements ?? []).map((element) => element.textRun?.content ?? "").join("");
      const cells = (table?.tableRows ?? []).flatMap((row) => row.tableCells ?? []);
      return cells.map((cell) => blocksText(cell.content)).join("");
    })
    .join("");
}
