// A Slides file as the Slides API sends it, cut down to the parts that hold words.
const TEXT = "text(textElements(textRun(content)))";
export const SLIDES_TEXT_FIELDS =
  `slides(pageElements(shape(${TEXT}),table(tableRows(tableCells(${TEXT}))),wordArt(renderedText),elementGroup),` +
  `slideProperties(notesPage(notesProperties(speakerNotesObjectId),pageElements(objectId,shape(${TEXT})))))`;

type Text = { textElements?: { textRun?: { content?: string } }[] };

type PageElement = {
  objectId?: string;
  shape?: { text?: Text };
  table?: { tableRows?: { tableCells?: { text?: Text }[] }[] };
  wordArt?: { renderedText?: string };
  elementGroup?: { children?: PageElement[] };
};

type Slide = {
  pageElements?: PageElement[];
  slideProperties?: {
    notesPage?: { notesProperties?: { speakerNotesObjectId?: string }; pageElements?: PageElement[] };
  };
};

export type GoogleSlides = { slides?: Slide[] };

// Stands on a line of its own between two slides. scoring/slides.py looks for
// it, and everything else sees it as an empty line.
export const NEXT_SLIDE = "\f";

// Every word people wrote on the slides and in the speaker notes. Slide numbers
// and other words that Google fills in by itself are left out.
export function slidesText({ slides = [] }: GoogleSlides): string {
  return slides.map((slide) => slideText(slide).replaceAll(NEXT_SLIDE, " ").trimEnd()).join(`\n${NEXT_SLIDE}\n`);
}

function slideText({ pageElements, slideProperties }: Slide): string {
  const notesPage = slideProperties?.notesPage;
  const notesId = notesPage?.notesProperties?.speakerNotesObjectId;
  // The notes page also has a small picture of the slide and a page number on it.
  const notes = notesPage?.pageElements?.filter(({ objectId }) => notesId && objectId === notesId);
  return elementsText(pageElements) + elementsText(notes);
}

function elementsText(elements: PageElement[] = []): string {
  return elements
    .map(({ shape, table, wordArt, elementGroup }) => {
      const cells = (table?.tableRows ?? []).flatMap((row) => row.tableCells ?? []);
      const texts = [textOf(shape?.text), ...cells.map((cell) => textOf(cell.text)), wordArt?.renderedText ?? ""];
      return texts.map(onOwnLine).join("") + elementsText(elementGroup?.children);
    })
    .join("");
}

function textOf(text: Text = {}): string {
  return (text.textElements ?? []).map(({ textRun }) => textRun?.content ?? "").join("");
}

function onOwnLine(text: string): string {
  return text === "" || text.endsWith("\n") ? text : `${text}\n`;
}
