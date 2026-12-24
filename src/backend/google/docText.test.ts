import { describe, expect, it } from "vitest";
import { docText } from "./docText";

const line = (...texts: string[]) => ({ paragraph: { elements: texts.map((content) => ({ textRun: { content } })) } });
const tab = (content: object[], more: object = {}) => ({ documentTab: { body: { content }, ...more } });

describe("docText", () => {
  it("joins the pieces of a line and keeps line breaks", () => {
    const doc = { tabs: [tab([{}, line("The dust storms ", "started", " in 1931.\n"), line("Farms lost their soil.\n")])] };
    expect(docText(doc)).toBe("The dust storms started in 1931.\nFarms lost their soil.");
  });

  it("is empty for a new Doc", () => {
    expect(docText({ tabs: [tab([line("\n")])] })).toBe("");
    expect(docText({})).toBe("");
  });

  it("reads tables cell by cell, also a table inside a table", () => {
    const inner = { table: { tableRows: [{ tableCells: [{ content: [line("inside\n")] }] }] } };
    const table = {
      table: {
        tableRows: [
          { tableCells: [{ content: [line("Year\n")] }, { content: [line("Storms\n")] }] },
          { tableCells: [{ content: [line("1932\n")] }, { content: [line("14\n"), inner] }] },
        ],
      },
    };
    expect(docText({ tabs: [tab([line("Before\n"), table, line("After\n")])] })).toBe(
      "Before\nYear\nStorms\n1932\n14\ninside\nAfter",
    );
  });

  it("adds footnotes in the same order every time", () => {
    const note = (text: string) => ({ content: [line(text)] });
    const body = [line("Text\n")];
    const first = { tabs: [tab(body, { footnotes: { b: note("Worster, 1979.\n"), a: note("Egan, 2006.\n") } })] };
    const second = { tabs: [tab(body, { footnotes: { a: note("Egan, 2006.\n"), b: note("Worster, 1979.\n") } })] };
    expect(docText(first)).toBe("Text\nEgan, 2006.\nWorster, 1979.");
    expect(docText(second)).toBe(docText(first));
  });

  it("reads every tab, and the tabs inside a tab", () => {
    const essay = { ...tab([line("Essay\n")]), childTabs: [{ ...tab([line("Sources\n")]), childTabs: [tab([line("Books\n")])] }] };
    expect(docText({ tabs: [essay, tab([line("Notes\n")])] })).toBe("Essay\nSources\nBooks\nNotes");
  });

  it("leaves out what nobody typed", () => {
    const contents = { tableOfContents: { content: [line("Chapter 1\n")] } };
    const picture = { paragraph: { elements: [{ inlineObjectElement: {} }, { textRun: { content: "A farm \uE907in 1935\n" } }] } };
    expect(docText({ tabs: [tab([contents, picture])] })).toBe("A farm in 1935");
  });
});
