import { describe, expect, it } from "vitest";
import { matchesSearch } from "./search";

const answer = "Many schools block new apps. If the site won’t open on school Wi-Fi, ask the IT office.";

describe("matchesSearch", () => {
  it("finds words in any order, and parts of words", () => {
    expect(matchesSearch(answer, "school blocks")).toBe(false);
    expect(matchesSearch(answer, "block school")).toBe(true);
    expect(matchesSearch(answer, "app")).toBe(true);
  });

  it("needs every word, not just one of them", () => {
    expect(matchesSearch(answer, "school phone")).toBe(false);
  });

  it("ignores capitals, apostrophes and dashes", () => {
    expect(matchesSearch(answer, "WON'T")).toBe(true);
    expect(matchesSearch(answer, "wont")).toBe(true);
    expect(matchesSearch(answer, "wifi")).toBe(true);
    expect(matchesSearch(answer, "wi-fi")).toBe(true);
  });

  it("matches everything while the box is empty", () => {
    expect(matchesSearch(answer, "")).toBe(true);
    expect(matchesSearch(answer, "   ")).toBe(true);
  });
});
