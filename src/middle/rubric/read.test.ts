import { describe, expect, it } from "vitest";
import { MOST_TASKS, readRubric } from "./read";

const titles = (text: string) => readRubric(text).map(({ title }) => title);

describe("readRubric", () => {
  it("reads a rubric with points, and sizes the tasks by them", () => {
    const text = `Dust Bowl Project Rubric
Name: ________
Introduction (10 points): States the question and why it matters
Research and evidence (30 points)
Uses at least four sources
Timeline - 20 pts
Works cited (5 points)
Total: 65 points`;
    expect(readRubric(text)).toEqual([
      { title: "Introduction", details: "States the question and why it matters", size: "S", guess: null },
      { title: "Research and evidence", details: "Uses at least four sources", size: "L", guess: null },
      { title: "Timeline", details: "", size: "M", guess: null },
      { title: "Works cited", details: "", size: "S", guess: null },
    ]);
  });

  it("reads a table copied from a Doc", () => {
    const text = [
      "Category\tExcellent\tGood\tFair",
      "Content\t15-20 points: covers all four causes\t10-14 points\t0-9 points",
      "Visuals\t8-10 points: clear map and photos\t5-7 points\t0-4 points",
    ].join("\n");
    expect(readRubric(text)).toEqual([
      { title: "Content", details: "covers all four causes", size: "M", guess: null },
      { title: "Visuals", details: "clear map and photos", size: "S", guess: null },
    ]);
  });

  it("reads a list, and lets the AI guess the sizes", () => {
    const text = `Your group will:
1. Write a full report about your city.
2. Interview a grandparent
• Make a list of your sources
(d) Bring a llama
Due: Friday`;
    expect(readRubric(text)).toEqual([
      { title: "Write a full report about your city", details: "", size: "L", guess: { size: "L", because: ["full", "report"] } },
      { title: "Interview a grandparent", details: "", size: "M", guess: { size: "M", because: ["interview"] } },
      { title: "Make a list of your sources", details: "", size: "S", guess: { size: "S", because: ["list"] } },
      { title: "Bring a llama", details: "", size: "S", guess: { size: "S", because: ["bring"] } },
    ]);
  });

  it("calls a task medium when nothing says how big it is", () => {
    expect(readRubric("- Zumba\n- Qwerty")).toEqual([
      { title: "Zumba", details: "", size: "M", guess: null },
      { title: "Qwerty", details: "", size: "M", guess: null },
    ]);
  });

  it("uses every line that says enough when there is no list", () => {
    expect(titles("Research the river\nDraw a map of it\nMap")).toEqual(["Research the river", "Draw a map of it"]);
  });

  it("tells work apart from the lines around it", () => {
    const text = `Name ________ Period 3
Criteria
Class presentation (20 points)
Good use of color (10 points)
Excellent (9-10 points): fits the topic
Fair - 5 points - some of it fits
Materials list (5 points)
Total 35 points`;
    expect(titles(text)).toEqual(["Class presentation", "Good use of color", "Materials list"]);
  });

  it("finds nothing in nothing", () => {
    expect(readRubric("")).toEqual([]);
    expect(readRubric("Due: Friday\nName:")).toEqual([]);
  });

  it("lists a task once, and stops at a limit", () => {
    expect(titles("- Draw the map\n- draw the map\n- Color it in")).toEqual(["Draw the map", "Color it in"]);
    const many = Array.from({ length: 60 }, (_, index) => `- Read chapter ${index + 1}`).join("\n");
    expect(titles(many)).toHaveLength(MOST_TASKS);
  });

  it("stays fast with strange text", () => {
    const start = performance.now();
    readRubric(`- ${"( 1 ".repeat(20_000)}\n- ${"a: ".repeat(20_000)}\n${" ".repeat(50_000)}x`);
    expect(performance.now() - start).toBeLessThan(500);
  });
});
