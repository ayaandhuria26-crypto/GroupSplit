import { describe, expect, it } from "vitest";
import { slidesText, type GoogleSlides } from "./slidesText";

const text = (...parts: string[]) => ({ textElements: [{}, ...parts.map((content) => ({ textRun: { content } }))] });
const box = (...parts: string[]) => ({ shape: { text: text(...parts) } });

describe("slidesText", () => {
  it("puts a mark between the slides", () => {
    const deck: GoogleSlides = {
      slides: [
        { pageElements: [box("Why cities get hotter\n")] },
        { pageElements: [box("Two ", "streets\n"), box("96 degrees\n", "79 degrees\n")] },
        {},
        { pageElements: [box("Any questions?\n")] },
      ],
    };
    expect(slidesText(deck)).toBe(
      "Why cities get hotter\n\f\nTwo streets\n96 degrees\n79 degrees\n\f\n\n\f\nAny questions?",
    );
  });

  it("reads tables, word art and boxes that are grouped", () => {
    const deck: GoogleSlides = {
      slides: [
        {
          pageElements: [
            { table: { tableRows: [{ tableCells: [{ text: text("Street\n") }, {}, { text: text("Degrees\n") }] }] } },
            { wordArt: { renderedText: "Hot!" } },
            { elementGroup: { children: [box("Shade\n"), { elementGroup: { children: [box("Water\n")] } }] } },
          ],
        },
      ],
    };
    expect(slidesText(deck)).toBe("Street\nDegrees\nHot!\nShade\nWater");
  });

  it("reads the speaker notes, and nothing else on their page", () => {
    const notesPage = {
      notesProperties: { speakerNotesObjectId: "notes" },
      pageElements: [{ objectId: "number", ...box("4\n") }, { objectId: "notes", ...box("Speak slowly\n") }],
    };
    expect(slidesText({ slides: [{ pageElements: [box("Trees\n")], slideProperties: { notesPage } }] })).toBe(
      "Trees\nSpeak slowly",
    );
  });

  it("leaves out words that Google fills in, like the slide number", () => {
    const withNumber = { shape: { text: { textElements: [{ autoText: { type: "SLIDE_NUMBER", content: "3" } }] } } };
    expect(slidesText({ slides: [{ pageElements: [withNumber as object, box("Trees\n")] }] })).toBe("Trees");
  });

  it("can’t be fooled by a mark that somebody typed", () => {
    expect(slidesText({ slides: [{ pageElements: [box("One\ftwo\n")] }] })).toBe("One two");
  });

  it("copes with an empty file", () => {
    expect(slidesText({})).toBe("");
    expect(slidesText({ slides: [{}] })).toBe("");
  });
});
